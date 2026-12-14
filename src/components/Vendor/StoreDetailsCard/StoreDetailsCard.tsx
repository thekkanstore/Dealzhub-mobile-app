import React, {useMemo} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {IStoreTable} from '../../../config/models/store';
import {colors} from '../../../config/styles/colors';
import {fontFamily} from '../../../config/styles/fontFamily';
import {fontScale, moderateScale} from '../../../config/styles/responsiveSize';
import TKButton from '../../Common/TKButton/TKButton';
import {strings} from '../../../utils/language/langauageUtils';
import {VendorScreenNavigationProp} from '../../../navigation/rootparamstypes';
import {navigationStrings} from '../../../navigation/navigationStrings';
import {VendorService} from '../../../services/vendor/vendorService';
import TKRenderIf from '../../Common/TKRenderIf/TKRenderIf';
import {useAppSelector} from '../../../redux/hooks';
import {getStoreSubscriptionState, isStoreOwnerUser} from '../../../utils/common/storeStatusUtils';

interface Props {
  storeDetails: IStoreTable;
  navigation: VendorScreenNavigationProp;
  isFromProductDetails?: boolean;
  isStoreOwner?: boolean;
}
const StoreDetailsCard: React.FC<Props> = ({
  storeDetails,
  navigation,
  isFromProductDetails = false,
  isStoreOwner: propIsStoreOwner,
}) => {
  const {user} = useAppSelector(state => state.user);

  const isOwner = useMemo(() => {
    if (propIsStoreOwner !== undefined) return propIsStoreOwner;
    return isStoreOwnerUser(storeDetails, user);
  }, [propIsStoreOwner, user, storeDetails]);

  const handleEditStore = () => {
    navigation.navigate(navigationStrings.REGISTER_USER_STACK, {
      screen: navigationStrings.STORE_DETAILS,
      params: {isEdit: true},
    });
  };
  const handleAddProduct = () => {
    navigation.navigate(navigationStrings.PRODUCT_UPDATE);
  };
  const {
    isPendingStatus,
    isPaymentPending,
    isExpired,
  } = getStoreSubscriptionState(storeDetails);

  const formattedAddress = [storeDetails?.address, storeDetails?.city, storeDetails?.state]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={styles.container}>
      {/* Store Bio */}
      {!!storeDetails?.bio && (
        <View style={styles.bioContainer}>
          <Text style={styles.bioText}>{storeDetails.bio}</Text>
        </View>
      )}

      {/* Store Metadata Card */}
      <View style={styles.infoCard}>
        {!!formattedAddress && (
          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>📍</Text>
            <Text style={styles.infoText} numberOfLines={2}>
              {formattedAddress}
            </Text>
          </View>
        )}

        {!!(storeDetails?.email || storeDetails?.phoneNumber) && (
          <View style={styles.contactContainer}>
            {!!storeDetails?.email && (
              <View style={styles.emailItem}>
                <Text style={styles.contactIcon}>✉️</Text>
                <Text
                  style={styles.contactEmailText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {storeDetails.email}
                </Text>
              </View>
            )}
            {!!storeDetails?.phoneNumber && (
              <View style={styles.phoneItem}>
                <Text style={styles.contactIcon}>📞</Text>
                <Text style={styles.contactPhoneText} numberOfLines={1}>
                  {storeDetails.phoneNumber}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      <TKRenderIf isRender={isOwner && !isFromProductDetails}>
        <View style={styles.buttonContainer}>
          <TKButton
            title={strings('button.edit')}
            type={'secondary'}
            style={isPendingStatus || isPaymentPending || isExpired ? styles.fullWidthButton : styles.button}
            onPress={handleEditStore}
          />
          <TKRenderIf isRender={!isPendingStatus && !isPaymentPending && !isExpired}>
            <TKButton
              title={strings('button.addProduct')}
              style={styles.button}
              onPress={handleAddProduct}
            />
          </TKRenderIf>
        </View>

        {isPaymentPending && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>Payment Pending. Tap Edit Store to complete payment.</Text>
          </View>
        )}

        {isExpired && (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>Subscription Expired. Tap Edit Store to renew your plan.</Text>
          </View>
        )}

        <TKRenderIf isRender={isPendingStatus && !isPaymentPending && !isExpired}>
          <View style={styles.pendingContainer}>
            <Text style={styles.pendingText}>Wait for approval to add product</Text>
          </View>
        </TKRenderIf>
      </TKRenderIf>
    </View>
  );
};

export default StoreDetailsCard;

const styles = StyleSheet.create({
  container: {
    gap: moderateScale(10),
    paddingHorizontal: moderateScale(16),
    paddingVertical: moderateScale(8),
  },
  bioContainer: {
    backgroundColor: '#F9FAFB',
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(8),
    borderRadius: moderateScale(10),
    borderLeftWidth: 3,
    borderLeftColor: colors.primaryButtonBackgroundColor || '#064E3B',
  },
  bioText: {
    color: '#374151',
    fontFamily: fontFamily.regular,
    fontSize: fontScale(13.5),
    lineHeight: fontScale(20),
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: moderateScale(10),
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(8),
    gap: moderateScale(6),
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: moderateScale(6),
  },
  infoIcon: {
    fontSize: fontScale(13),
    marginTop: moderateScale(1),
  },
  infoText: {
    flex: 1,
    color: '#4B5563',
    fontFamily: fontFamily.medium,
    fontSize: fontScale(12.5),
    lineHeight: fontScale(18),
  },
  contactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: moderateScale(8),
    paddingTop: moderateScale(6),
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  emailItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
  },
  phoneItem: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
    marginLeft: 'auto',
  },
  contactIcon: {
    fontSize: fontScale(12),
  },
  contactEmailText: {
    flexShrink: 1,
    color: '#4B5563',
    fontFamily: fontFamily.medium,
    fontSize: fontScale(12),
    lineHeight: fontScale(17),
  },
  contactPhoneText: {
    color: '#4B5563',
    fontFamily: fontFamily.medium,
    fontSize: fontScale(12),
    lineHeight: fontScale(17),
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  button: {
    width: '48%',
  },
  fullWidthButton: {
    width: '100%',
  },
  pendingContainer: {
    backgroundColor: '#FEF3C7',
    paddingVertical: moderateScale(10),
    paddingHorizontal: moderateScale(16),
    borderRadius: moderateScale(8),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pendingText: {
    color: '#92400E',
    fontFamily: fontFamily.medium,
    fontSize: fontScale(13),
    textAlign: 'center',
  },
  warningBox: {
    backgroundColor: '#FEE2E2',
    paddingVertical: moderateScale(10),
    paddingHorizontal: moderateScale(16),
    borderRadius: moderateScale(8),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  warningText: {
    color: '#991B1B',
    fontFamily: fontFamily.semiBold,
    fontSize: fontScale(13),
    textAlign: 'center',
  },
});
