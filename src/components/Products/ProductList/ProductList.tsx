import React, {useCallback} from 'react';
import {
  Animated,
  FlatList,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  ListRenderItem,
} from 'react-native';
import {useGetAllStoreProducts, useGetProductsList} from '../../../react-queries/product/productQueries';
import {useGetUserDetails} from '../../../react-queries/user/userQueries';
import {IProductTable} from '../../../config/models/product';
import {colors} from '../../../config/styles/colors';
import {fontScale, moderateScale, verticalScale} from '../../../config/styles/responsiveSize';
import {fontFamily} from '../../../config/styles/fontFamily';
import TKRenderIf from '../../Common/TKRenderIf/TKRenderIf';
import ProductCard from '../ProductCard/ProductCard';
import TKNoProductFound from '../../Common/TKNoProductFound/TKNoProductFound';
import {ProductGridSkeleton} from '../../Common/Skeleton';
import {strings} from '../../../utils/language/langauageUtils';

interface ProductListProps {
  storeId?: string;
  categoryId?: string;
  limit?: number;
  onProductPress?: (product: IProductTable) => void;
  isActive?: boolean;
  isVendor?: boolean;
  ListHeaderComponent?: React.ComponentType<any> | React.ReactElement | null;
  ListFooterComponent?: React.ComponentType<any> | React.ReactElement | null;
  selectedSubCategoryId?: string | null;
  searchQuery?: string;
  location?: string;
  onScroll?: any;
  scrollEventThrottle?: number;
  contentContainerStyle?: any;
}

const ProductList = React.forwardRef<any, ProductListProps>(({
  storeId,
  categoryId,
  limit = 20,
  onProductPress,
  ListHeaderComponent,
  ListFooterComponent,
  isActive,
  isVendor,
  selectedSubCategoryId,
  searchQuery,
  location,
  onScroll,
  scrollEventThrottle = 16,
  contentContainerStyle,
}, ref) => {
  const trimmedSearch = searchQuery?.trim() ?? '';
  const isStoreSearchActive = Boolean(trimmedSearch && storeId);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useGetProductsList({storeId, categoryId, limit, isActive, location});

  const {
    data: allStoreProducts = [],
    isLoading: isLoadingAllStoreProducts,
    isRefetching: isRefetchingAllStoreProducts,
    refetch: refetchAllStoreProducts,
  } = useGetAllStoreProducts(storeId, isStoreSearchActive);

  const products = React.useMemo(() => {
    let allProducts: IProductTable[] = isStoreSearchActive
      ? allStoreProducts
      : data?.pages.flatMap(page => page.products) || [];
    if (!isVendor) {
      allProducts = allProducts.filter(p => {
        const store = p.store;
        if (!store) return true;

        const status = store.vendorStatus?.toLowerCase();
        const isStatusValid = storeId ? (status === 'approved' || status === 'private') : status === 'approved';
        if (!isStatusValid) return false;

        if (store.paymentStatus && store.paymentStatus.toLowerCase() !== 'paid') {
          return false;
        }

        if (store.subscriptionEndDate) {
          // @ts-ignore
          const endDate = store.subscriptionEndDate.toDate ? store.subscriptionEndDate.toDate() : new Date(store.subscriptionEndDate);
          if (new Date() > endDate) {
            return false; // Expired subscription
          }
        }

        return true;
      });
    }
    if (isStoreSearchActive && categoryId) {
      allProducts = allProducts.filter(
        p => p.categoryId === categoryId || p.category?.id === categoryId,
      );
    }
    if (selectedSubCategoryId) {
      allProducts = allProducts.filter(p => p.subcategoryIds?.includes(selectedSubCategoryId));
    }
    if (trimmedSearch) {
      const searchWords = trimmedSearch.toLowerCase().split(/\s+/).filter(Boolean);
      allProducts = allProducts.filter(p => {
        const productNameLower = (p.name || p.nameLower || '').toLowerCase();
        const tokens: string[] = Array.isArray((p as any).searchTokens)
          ? (p as any).searchTokens
          : [];
        return searchWords.every(
          word => productNameLower.includes(word) || tokens.includes(word),
        );
      });
    }
    return allProducts;
  }, [
    isStoreSearchActive,
    allStoreProducts,
    data?.pages,
    isVendor,
    storeId,
    categoryId,
    selectedSubCategoryId,
    trimmedSearch,
  ]);

  // If in-memory filter eliminated all items in the current page, but more pages exist in Firestore,
  // auto-fetch next page so the user isn't stuck on an unscrollable empty screen
  React.useEffect(() => {
    if (
      !isStoreSearchActive &&
      hasNextPage &&
      !isFetchingNextPage &&
      !isLoading &&
      products.length === 0 &&
      (data?.pages?.length ?? 0) > 0
    ) {
      fetchNextPage();
    }
  }, [
    isStoreSearchActive,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    products.length,
    data?.pages?.length,
    fetchNextPage,
  ]);

  const {data: userDetails} = useGetUserDetails(true);
  const favorites = userDetails?.favorites || [];

  const renderProduct: ListRenderItem<IProductTable> = useCallback(
    ({item}) => (
      <ProductCard 
        product={item} 
        onPress={() => onProductPress?.(item)} 
        isVendor={isVendor} 
        isFavorite={favorites.includes(item.id)}
      />
    ),
    [onProductPress, isVendor, favorites],
  );

  const renderFooter = () => (
    <View style={styles.footerContainer}>
      <TKRenderIf isRender={!isStoreSearchActive && isFetchingNextPage}>
        <ActivityIndicator
          size="small"
          color={colors.primaryButtonBackgroundColor}
          style={styles.loader}
        />
      </TKRenderIf>
      <TKRenderIf isRender={(isStoreSearchActive || !hasNextPage) && products.length > 0 && !isLoading}>
        <Text style={styles.endText}>No more products</Text>
      </TKRenderIf>
      {ListFooterComponent && typeof ListFooterComponent === 'function' && <ListFooterComponent />}
      {ListFooterComponent && typeof ListFooterComponent !== 'function' && ListFooterComponent}
    </View>
  );

  const handleLoadMore = () => {
    if (!isStoreSearchActive && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  const handleRefresh = () => {
    refetch();
    if (storeId) {
      refetchAllStoreProducts();
    }
  };

  const isInitialLoading = isStoreSearchActive
    ? isLoadingAllStoreProducts && products.length === 0
    : (isLoading && products.length === 0) ||
      (hasNextPage && products.length === 0 && (data?.pages?.length ?? 0) > 0);

  return (
    <Animated.FlatList
      ref={ref}
      data={products}
      renderItem={renderProduct}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      onEndReached={handleLoadMore}
      onEndReachedThreshold={0.1}
      ListHeaderComponent={ListHeaderComponent}
      ListFooterComponent={renderFooter}
      ListEmptyComponent={
        isInitialLoading ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <TKNoProductFound
            title={
              error
                ? strings('labels.failedToLoadProducts')
                : trimmedSearch
                ? `No products matching "${trimmedSearch}"`
                : strings('labels.sorryNoResultFound')
            }
          />
        )
      }
      numColumns={2}
      columnWrapperStyle={styles.row}
      refreshControl={
        <RefreshControl
          refreshing={isStoreSearchActive ? isRefetchingAllStoreProducts : isRefetching}
          onRefresh={handleRefresh}
          colors={[colors.primaryButtonBackgroundColor]}
        />
      }
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={scrollEventThrottle}
      contentContainerStyle={[styles.contentContainer, contentContainerStyle]}
    />
  );
});

export default ProductList;

const styles = StyleSheet.create({
  contentContainer: {
    flexGrow: 1,
  },
  row: {
    justifyContent: 'space-between',
    paddingHorizontal: moderateScale(8),
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(40),
  },
  loadingText: {
    marginTop: verticalScale(10),
    fontSize: fontScale(14),
    color: colors.primaryTextColor,
    fontFamily: fontFamily.medium,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: verticalScale(40),
  },
  emptyText: {
    fontSize: fontScale(16),
    color: colors.secondaryTextColor,
    fontFamily: fontFamily.medium,
    textAlign: 'center',
  },
  footerContainer: {
    paddingVertical: verticalScale(20),
    alignItems: 'center',
  },
  loader: {
    marginVertical: verticalScale(10),
  },
  endText: {
    fontSize: fontScale(12),
    color: colors.primaryTextColor,
    fontFamily: fontFamily.regular,
  },
  productCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: moderateScale(12),
    padding: moderateScale(16),
    marginVertical: verticalScale(8),
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: fontScale(16),
    fontFamily: fontFamily.semiBold,
    color: colors.primaryTextColor,
    marginBottom: verticalScale(4),
  },
  productDescription: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.regular,
    color: colors.secondaryTextColor,
    marginBottom: verticalScale(8),
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: verticalScale(8),
  },
  actualPrice: {
    fontSize: fontScale(16),
    fontFamily: fontFamily.bold,
    color: colors.primaryTextColor,
    marginRight: moderateScale(8),
  },
  discountPrice: {
    fontSize: fontScale(14),
    fontFamily: fontFamily.medium,
    color: '#FF6B6B',
    textDecorationLine: 'line-through',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusBadge: {
    paddingHorizontal: moderateScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(4),
    marginRight: moderateScale(8),
  },
  inStockBadge: {
    backgroundColor: '#E8F5E8',
  },
  outOfStockBadge: {
    backgroundColor: '#FFE8E8',
  },
  statusText: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
  },
  inStockText: {
    color: '#4CAF50',
  },
  outOfStockText: {
    color: '#F44336',
  },
  secondHandBadge: {
    paddingHorizontal: moderateScale(8),
    paddingVertical: verticalScale(4),
    borderRadius: moderateScale(4),
    backgroundColor: '#FFF3E0',
  },
  secondHandText: {
    fontSize: fontScale(12),
    fontFamily: fontFamily.medium,
    color: '#FF9800',
  },
});
