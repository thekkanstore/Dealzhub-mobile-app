import React, {useMemo, useState, useEffect} from 'react';
import {Alert, Linking, StyleSheet, Text, View, Image, TouchableOpacity} from 'react-native';
import {Formik} from 'formik';
import {useNavigation, useRoute} from '@react-navigation/native';
import {KeyboardAwareScrollView} from 'react-native-keyboard-controller';
import {onlyNumbers} from '../../utils/common/numberUtils';
import {strings} from '../../utils/language/langauageUtils';
import TKSecondaryTextInput from '../../components/Common/TKSecondaryTextInput/TKSecondaryTextInput';
import TKButton from '../../components/Common/TKButton/TKButton';
import {shouldShowError} from '../../utils/common/errorUtils';
import {fontScale, moderateScale} from '../../config/styles/responsiveSize';
import TKHeader from '../../components/Common/TKHeader/TKHeader';
import {storeDetailsInitialValues} from '../../utils/initialValues/storeDetailsInitialValues';
import {IStoreRequestBody} from '../../config/models/store';
import {storeDetailsValidationsSchema} from '../../utils/validations/storeDetailsValidation';
import TKDropdown from '../../components/Common/TKDropdown/TKDropdown';
import {DistrictList} from '../../config/common/constants';
import {
  useCreateNewUserStore,
  useGetStoreDetails,
  useUpdateUserStore,
} from '../../react-queries/store/storeQueries';
import {updateNewUserStatus} from '../../redux/userSlice';
import {colors} from '../../config/styles/colors';
import {useAppSelector} from '../../redux/hooks';
import {fontFamily} from '../../config/styles/fontFamily';
import SubscriptionPlanModal, {
  PlanItem,
} from '../../components/Vendor/SubscriptionPlanModal/SubscriptionPlanModal';
import {initiateCashfreeWebPayment} from '../../services/vendor/cashfreeService';
import {pickImageFromCamera, pickImageFromGallery, FilePickerResult} from '../../utils/filePicker';
import {uploadFilePickerResult} from '../../services/firestore/imageUploadService';
import {showErrorToast} from '../../utils/common/toastUtils';
import TKModal from '../../components/Common/TKModal/TKModal';
import {getStoreSubscriptionState} from '../../utils/common/storeStatusUtils';
import {updateUserStore} from '../../services/firestore/storeFirestoreService';
import {queryClient} from '../../../App';

const StoreDetailsForm = () => {
  const {mutateAsync: createStoreAsync, isPending: createStoreLoader} = useCreateNewUserStore();
  const {mutate: updateStore, isPending: updateStoreLoader} = useUpdateUserStore();
  const {data: storeDetails} = useGetStoreDetails();
  // eslint-disable-next-line no-unsafe-optional-chaining
  const {isEdit = false} = (useRoute()?.params as any) || {};
  const navigation = useNavigation();
  const user = useAppSelector(state => state.user.user);

  const [logoUri, setLogoUri] = useState<string | null>(
    storeDetails?.logoUrl || storeDetails?.logo || null,
  );
  const [newLogoPicked, setNewLogoPicked] = useState<FilePickerResult | null>(null);
  const [isLogoRemoved, setIsLogoRemoved] = useState<boolean>(false);
  const [isPhotoOptionModalVisible, setIsPhotoOptionModalVisible] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);

  useEffect(() => {
    if (storeDetails && !newLogoPicked && !isLogoRemoved) {
      setLogoUri(storeDetails.logoUrl || storeDetails.logo || null);
    }
  }, [storeDetails, newLogoPicked, isLogoRemoved]);

  const handlePickFromCamera = async () => {
    setIsPhotoOptionModalVisible(false);
    try {
      await pickImageFromCamera(
        {
          allowedTypes: ['image'],
          maxSizeInMB: 5,
          imageQuality: 0.8 as any,
        },
        (file: FilePickerResult) => {
          setNewLogoPicked(file);
          setLogoUri(file.uri || file.path || null);
          setIsLogoRemoved(false);
        },
        (error: string) => {
          showErrorToast(error);
        },
      );
    } catch (e) {
      showErrorToast('Failed to open camera');
    }
  };

  const handlePickFromGallery = async () => {
    setIsPhotoOptionModalVisible(false);
    try {
      await pickImageFromGallery(
        {
          allowedTypes: ['image'],
          maxSizeInMB: 5,
          imageQuality: 0.8 as any,
        },
        (file: FilePickerResult) => {
          setNewLogoPicked(file);
          setLogoUri(file.uri || file.path || null);
          setIsLogoRemoved(false);
        },
        (error: string) => {
          showErrorToast(error);
        },
      );
    } catch (e) {
      showErrorToast('Failed to open gallery');
    }
  };

  const handleRemoveLogo = () => {
    setNewLogoPicked(null);
    setLogoUri(null);
    setIsLogoRemoved(true);
  };

  const initialValues: IStoreRequestBody = useMemo(() => {
    return storeDetailsInitialValues(storeDetails ?? undefined);
  }, [storeDetails]);

  const {
    isPaymentPending,
    subscriptionEndDate,
    isExpired,
    isPaid,
    isActive,
  } = getStoreSubscriptionState(storeDetails);
  const isSubscriptionActive = isEdit && isActive;

  const [selectedPlan, setSelectedPlan] = useState<PlanItem>({
    id: '12_months',
    title: '12 MONTHS',
    price: 2999,
    period: '12 Months',
    tagline: 'More features. More support. More visibility. More growth.',
    features: [],
  });
  const [isPlanModalVisible, setIsPlanModalVisible] = useState(false);
  const [isCashfreeLoading, setIsCashfreeLoading] = useState(false);

  const handleLaunchEditPayment = async (planId: '3_months' | '12_months', amount: number) => {
    if (!storeDetails?.id) return;
    const orderId = `order_${storeDetails.id}_${Date.now()}`;
    setIsCashfreeLoading(true);
    try {
      // 1. Create Cashfree order FIRST before touching Firestore
      const checkoutUrl = await initiateCashfreeWebPayment({
        orderId,
        orderAmount: amount,
        customerName: storeDetails.storeName || 'Store',
        customerEmail: storeDetails.email || 'vendor@dealzhub.co.in',
        customerPhone: storeDetails.phoneNumber?.toString() || '9999999999',
      });

      // 2. Persist paymentOrderId (without degrading already-PAID renewal status)
      const updateFields: Record<string, any> = {
        paymentOrderId: orderId,
        subscriptionPlan: planId,
        subscriptionAmount: amount,
      };
      if (!isPaid) {
        updateFields.paymentStatus = 'pending';
      }
      await updateUserStore(user?.user?.id ?? '', updateFields);
      await queryClient.invalidateQueries({queryKey: ['getStoreDetails']});

      // 3. Open Cashfree checkout in browser
      if (checkoutUrl) {
        await Linking.openURL(checkoutUrl);
      }
    } catch (e: any) {
      console.error('Payment launch error:', e);
      Alert.alert('Payment Error', e?.message || 'Failed to open payment link');
    } finally {
      setIsCashfreeLoading(false);
    }
  };

  const handleSubmit = async (values: IStoreRequestBody) => {
    const normalizedEmail = values.email ? values.email.trim().toLowerCase() : '';
    const cityValue =
      (typeof values.city === 'object' && values.city !== null ? values.city.value : values.city) ??
      '';

    let finalLogoUrl = logoUri || '';
    if (newLogoPicked) {
      setIsUploadingLogo(true);
      try {
        const currentUserId = user?.user?.id || 'vendor';
        const uploadRes = await uploadFilePickerResult(
          newLogoPicked,
          `images/stores/${currentUserId}`,
        );
        if (uploadRes.success && uploadRes.url) {
          finalLogoUrl = uploadRes.url;
        } else {
          Alert.alert('Upload Error', uploadRes.error || 'Failed to upload store logo');
          setIsUploadingLogo(false);
          return;
        }
      } catch (err: any) {
        Alert.alert('Upload Error', err?.message || 'Failed to upload store logo');
        setIsUploadingLogo(false);
        return;
      } finally {
        setIsUploadingLogo(false);
      }
    } else if (isLogoRemoved) {
      finalLogoUrl = '';
    }

    if (isEdit) {
      updateStore(
        {
          ...values,
          email: normalizedEmail,
          city: cityValue,
          logoUrl: finalLogoUrl,
          logo: finalLogoUrl,
        },
        {
          onSuccess: () => {
            navigation.goBack();
          },
        },
      );
      return;
    }

    const cleanStoreName = values.storeName
      ? values.storeName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)
      : 'vendor';
    const orderId = `order_${Date.now()}_${cleanStoreName || 'vendor'}`;

    setIsCashfreeLoading(true);
    try {
      // 1. Create Cashfree payment order & get web checkout URL FIRST
      const checkoutUrl = await initiateCashfreeWebPayment({
        orderId,
        orderAmount: selectedPlan.price,
        customerName: values.storeName,
        customerEmail: normalizedEmail || values.email,
        customerPhone: values.phoneNumber?.toString() || '9999999999',
      });

      // 2. Save store document in Firestore with pending status and order ID
      await createStoreAsync({
        ...values,
        email: normalizedEmail,
        city: cityValue,
        logoUrl: finalLogoUrl,
        logo: finalLogoUrl,
        subscriptionPlan: selectedPlan.id,
        subscriptionAmount: selectedPlan.price,
        paymentStatus: 'pending',
        paymentOrderId: orderId,
        vendorStatus: 'pending',
      });

      // 3. Immediately launch the Cashfree checkout page in the web browser
      if (checkoutUrl) {
        await Linking.openURL(checkoutUrl);
      }

      // 4. Update status and navigate in the background
      updateNewUserStatus(false);
      if (navigation.canGoBack()) {
        navigation.goBack();
      }
    } catch (err: any) {
      console.error('Cashfree payment error:', err);
      Alert.alert(
        'Payment Error',
        err?.message ||
          'Could not initiate Cashfree checkout. Please check your details and try again.',
      );
    } finally {
      setIsCashfreeLoading(false);
    }
  };
  return (
    <>
      <TKHeader
        header={strings('labels.storeDetails')}
        containerStyle={styles.headerContainer}
        rightComponent={
          !isEdit ? (
            <TouchableOpacity onPress={() => updateNewUserStatus(false)} hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <Text style={{color: colors.primaryTextColor, fontSize: fontScale(14), fontFamily: fontFamily.medium}}>
                Skip
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
      />
      <Formik<IStoreRequestBody>
        initialValues={initialValues}
        validationSchema={storeDetailsValidationsSchema}
        onSubmit={handleSubmit}>
        {({
          handleChange,
          handleBlur,
          handleSubmit,
          values,
          errors,
          touched,
          isValid,
          dirty,
          setFieldValue,
        }) => (
          <View style={styles.container}>
            <KeyboardAwareScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps={'handled'}
              bounces={false}>
              {/* Store Profile Picture / Logo Section */}
              <View style={styles.logoSectionContainer}>
                <Text style={styles.logoSectionLabel}>Store Logo / Profile Picture</Text>
                <View style={styles.logoRow}>
                  <View style={styles.logoAvatarWrapper}>
                    {logoUri ? (
                      <Image source={{uri: logoUri}} style={styles.logoImage} resizeMode="cover" />
                    ) : (
                      <View style={styles.logoPlaceholder}>
                        <Text style={styles.logoPlaceholderIcon}>🏪</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.logoActionsContainer}>
                    <TouchableOpacity
                      style={styles.uploadLogoButton}
                      onPress={() => setIsPhotoOptionModalVisible(true)}>
                      <Text style={styles.uploadLogoButtonText}>
                        {logoUri ? 'Change Photo' : 'Upload Store Logo'}
                      </Text>
                    </TouchableOpacity>
                    {!!logoUri && (
                      <TouchableOpacity style={styles.removeLogoButton} onPress={handleRemoveLogo}>
                        <Text style={styles.removeLogoButtonText}>Remove Photo</Text>
                      </TouchableOpacity>
                    )}
                    <Text style={styles.logoHelpText}>PNG, JPG, WEBP up to 5MB</Text>
                  </View>
                </View>
              </View>

              <TKSecondaryTextInput
                label={strings('labels.storeName')}
                isRequired
                value={values.storeName}
                onChangeText={data => handleChange('storeName')(data)}
                onBlur={handleBlur('storeName')}
                error={
                  shouldShowError<IStoreRequestBody>(initialValues, 'storeName', touched, errors)
                    ? errors.storeName
                    : undefined
                }
                placeholder={strings('placeholder.storeName')}
              />
              <TKSecondaryTextInput
                label="Store Bio / Tagline"
                value={values.bio}
                onChangeText={data => handleChange('bio')(data)}
                onBlur={handleBlur('bio')}
                placeholder="Brief description or tagline for your store"
              />
              <TKSecondaryTextInput
                label={strings('labels.storeEmailAddress')}
                isRequired
                value={values.email}
                onChangeText={data => handleChange('email')(data)}
                onBlur={handleBlur('email')}
                error={
                  shouldShowError<IStoreRequestBody>(initialValues, 'email', touched, errors)
                    ? errors.email
                    : undefined
                }
                placeholder={strings('placeholder.storeEmailAddress')}
              />
              <TKSecondaryTextInput
                label={strings('labels.storePhoneNumber')}
                isRequired
                value={values.phoneNumber?.toString()}
                onChangeText={data => handleChange('phoneNumber')(onlyNumbers(data))}
                onBlur={handleBlur('phoneNumber')}
                error={
                  shouldShowError<IStoreRequestBody>(initialValues, 'phoneNumber', touched, errors)
                    ? errors.phoneNumber
                    : undefined
                }
                placeholder={strings('placeholder.storePhoneNumber')}
              />
              <TKSecondaryTextInput
                label={strings('labels.storeAddress')}
                isRequired
                value={values.address}
                onChangeText={data => handleChange('address')(data)}
                onBlur={handleBlur('address')}
                error={
                  shouldShowError<IStoreRequestBody>(initialValues, 'address', touched, errors)
                    ? errors.address
                    : undefined
                }
                placeholder={strings('placeholder.storeAddress')}
                containerStyle={styles.addressInputStyle}
              />
              <TKDropdown
                label={strings('labels.storeCity')}
                isRequired
                data={DistrictList}
                labelKey={'name'}
                isVisible={false}
                onPress={data => setFieldValue('city', data)}
                selectedItem={values.city}
                error={
                  touched.city && errors.city
                    ? typeof errors.city === 'string'
                      ? errors.city
                      : (errors.city as any)?.name || 'City is required'
                    : undefined
                }
                placeholder={strings('placeholder.storeCity')}
              />
              <TKSecondaryTextInput
                label={strings('labels.storeState')}
                isRequired
                value={values.state}
                onChangeText={data => handleChange('state')(data)}
                onBlur={handleBlur('state')}
                error={
                  shouldShowError<IStoreRequestBody>(initialValues, 'state', touched, errors)
                    ? errors.state
                    : undefined
                }
                placeholder={strings('placeholder.storeState')}
                editable={false}
              />

              {isEdit && isPaymentPending && (
                <View style={styles.pendingPayBox}>
                  <Text style={styles.warningTitle}>Payment Required</Text>
                  <Text style={styles.warningSubText}>
                    Your shop registration payment is pending.
                  </Text>
                  <TKButton
                    title={`Complete Payment (₹${storeDetails?.subscriptionAmount || 2999})`}
                    type="primary"
                    style={{marginTop: moderateScale(10)}}
                    isLoading={isCashfreeLoading}
                    onPress={() => {
                      if (!storeDetails?.id) return;
                      const planId = (storeDetails.subscriptionPlan === '3_months' ? '3_months' : '12_months');
                      const amount = storeDetails.subscriptionAmount || (planId === '3_months' ? 899 : 2999);
                      handleLaunchEditPayment(planId, amount);
                    }}
                  />
                </View>
              )}

              {isEdit && isExpired && (
                <View style={styles.expiredBox}>
                  <Text style={styles.warningTitle}>Subscription Expired</Text>
                  <Text style={styles.warningSubText}>
                    Your plan expired on {subscriptionEndDate?.toLocaleDateString('en-IN') || ''}.
                  </Text>
                  <TKButton
                    title="Renew / Upgrade Subscription"
                    type="primary"
                    style={{marginTop: moderateScale(10)}}
                    onPress={() => setIsPlanModalVisible(true)}
                  />
                </View>
              )}

              {isSubscriptionActive && (
                <View style={styles.activePlanBox}>
                  <Text style={styles.activePlanTitle}>ACTIVE SUBSCRIPTION</Text>
                  <Text style={styles.activePlanText}>
                    {storeDetails?.subscriptionPlan === '3_months'
                      ? '3 Months (₹899)'
                      : '12 Months (₹2,999)'}
                  </Text>
                  <Text style={styles.activePlanSub}>
                    Valid until: {subscriptionEndDate?.toLocaleDateString('en-IN') || 'N/A'}
                  </Text>
                </View>
              )}

              {!isEdit && (
                <View style={styles.planCard}>
                  <View>
                    <Text style={styles.planCardSubTitle}>SUBSCRIPTION PLAN</Text>
                    <Text style={styles.planCardTitle}>
                      {selectedPlan.id === '3_months' ? '3 Months (₹899)' : '12 Months (₹2,999)'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.changePlanBtn}
                    onPress={() => setIsPlanModalVisible(true)}>
                    <Text style={styles.changePlanText}>Change Plan</Text>
                  </TouchableOpacity>
                </View>
              )}
            </KeyboardAwareScrollView>

            <TKButton
              title={isEdit ? 'Update Store' : `Proceed to Pay (₹${selectedPlan.price})`}
              onPress={() => handleSubmit()}
              isLoading={
                createStoreLoader || updateStoreLoader || isCashfreeLoading || isUploadingLogo
              }
              isDisabled={!isValid || (!dirty && !newLogoPicked && !isLogoRemoved)}
            />

            <SubscriptionPlanModal
              isVisible={isPlanModalVisible}
              onClose={() => setIsPlanModalVisible(false)}
              onSelectPlan={plan => {
                setIsPlanModalVisible(false);
                if (isEdit && isExpired) {
                  handleLaunchEditPayment(plan.id, plan.price);
                } else {
                  setSelectedPlan(plan);
                }
              }}
              initialPlanId={(storeDetails?.subscriptionPlan === '3_months' ? '3_months' : selectedPlan.id)}
            />

            <TKModal
              isVisible={isPhotoOptionModalVisible}
              onClose={() => setIsPhotoOptionModalVisible(false)}
              header="Select Store Logo"
              showCloseButton>
              <View style={styles.modalContent}>
                <TouchableOpacity style={styles.modalOption} onPress={handlePickFromCamera}>
                  <View style={styles.modalOptionIcon}>
                    <Text style={styles.modalIconText}>📷</Text>
                  </View>
                  <View style={styles.modalOptionTextWrapper}>
                    <Text style={styles.modalOptionTitle}>Take Photo</Text>
                    <Text style={styles.modalOptionSubtitle}>Use your device camera</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalOption, styles.lastModalOption]}
                  onPress={handlePickFromGallery}>
                  <View style={styles.modalOptionIcon}>
                    <Text style={styles.modalIconText}>🖼️</Text>
                  </View>
                  <View style={styles.modalOptionTextWrapper}>
                    <Text style={styles.modalOptionTitle}>Choose from Gallery</Text>
                    <Text style={styles.modalOptionSubtitle}>Select an existing image</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </TKModal>
          </View>
        )}
      </Formik>
    </>
  );
};

export default StoreDetailsForm;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(10),
    backgroundColor: colors.primaryBackgroundColor,
  },
  addressInputStyle: {
    height: 100,
    alignItems: 'flex-start',
  },
  headerContainer: {
    paddingHorizontal: moderateScale(16),
  },
  planCard: {
    backgroundColor: '#064E3B',
    padding: moderateScale(14),
    borderRadius: moderateScale(12),
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: moderateScale(10),
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  planCardSubTitle: {
    fontSize: fontScale(11),
    fontFamily: fontFamily.bold,
    color: '#A7F3D0',
  },
  planCardTitle: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.bold,
    color: '#F59E0B',
    marginTop: moderateScale(2),
  },
  changePlanBtn: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(12),
  },
  changePlanText: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
    color: '#FFFFFF',
  },
  pendingPayBox: {
    backgroundColor: '#FEF3C7',
    padding: moderateScale(14),
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginVertical: moderateScale(10),
  },
  expiredBox: {
    backgroundColor: '#FEE2E2',
    padding: moderateScale(14),
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: '#FCA5A5',
    marginVertical: moderateScale(10),
  },
  activePlanBox: {
    backgroundColor: '#064E3B',
    padding: moderateScale(14),
    borderRadius: moderateScale(12),
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginVertical: moderateScale(10),
  },
  warningTitle: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.bold,
    color: '#92400E',
  },
  warningSubText: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.regular,
    color: '#B45309',
    marginTop: moderateScale(2),
  },
  activePlanTitle: {
    fontSize: fontScale(11),
    fontFamily: fontFamily.bold,
    color: '#A7F3D0',
    letterSpacing: 0.5,
  },
  activePlanText: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.bold,
    color: '#F59E0B',
    marginTop: moderateScale(2),
  },
  activePlanSub: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
    color: '#ECFDF5',
    marginTop: moderateScale(2),
  },
  logoSectionContainer: {
    marginVertical: moderateScale(12),
    backgroundColor: '#F9FAFB',
    borderRadius: moderateScale(16),
    padding: moderateScale(14),
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  logoSectionLabel: {
    fontSize: fontScale(13),
    fontFamily: fontFamily.bold,
    color: colors.primaryTextColor,
    marginBottom: moderateScale(10),
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoAvatarWrapper: {
    width: moderateScale(76),
    height: moderateScale(76),
    borderRadius: moderateScale(16),
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: moderateScale(14),
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  logoPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  logoPlaceholderIcon: {
    fontSize: fontScale(28),
  },
  logoActionsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  uploadLogoButton: {
    backgroundColor: colors.primaryButtonBackgroundColor || '#528E6B',
    paddingVertical: moderateScale(7),
    paddingHorizontal: moderateScale(14),
    borderRadius: moderateScale(18),
    alignSelf: 'flex-start',
  },
  uploadLogoButtonText: {
    color: '#FFFFFF',
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
  },
  removeLogoButton: {
    marginTop: moderateScale(6),
    alignSelf: 'flex-start',
  },
  removeLogoButtonText: {
    color: '#EF4444',
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
  },
  logoHelpText: {
    fontSize: fontScale(11),
    fontFamily: fontFamily.regular,
    color: colors.secondaryTextColor || '#6B7280',
    marginTop: moderateScale(4),
  },
  modalContent: {
    paddingVertical: moderateScale(10),
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: moderateScale(14),
    paddingHorizontal: moderateScale(16),
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  lastModalOption: {
    borderBottomWidth: 0,
  },
  modalOptionIcon: {
    width: moderateScale(40),
    height: moderateScale(40),
    borderRadius: moderateScale(20),
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: moderateScale(12),
  },
  modalIconText: {
    fontSize: fontScale(20),
  },
  modalOptionTextWrapper: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.medium,
    color: colors.primaryTextColor,
  },
  modalOptionSubtitle: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.regular,
    color: colors.secondaryTextColor,
    marginTop: moderateScale(2),
  },
});
