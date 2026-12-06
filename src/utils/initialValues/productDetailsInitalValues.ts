import {IProduct} from '../../config/models/product';
import {IStoreTable} from '../../config/models/store';
import {toSnakeCase} from '../common/stringsUtils';

export const productDetailsInitalValues = (
  storeDetails?: IStoreTable | null,
  productDetails?: IProduct | null,
) => {
  const oldImage = productDetails?.image
    ? [
        {
          name: `${productDetails?.name}.jpg`,
          apiUri: productDetails?.image,
        },
      ]
    : [];
  const newImages =
    productDetails?.images?.map(image => ({
      name: `${productDetails?.name}.jpg`,
      apiUri: image,
    })) ?? [];
  const images = newImages?.length ? newImages : oldImage;

  const imagePath = productDetails
    ? (productDetails?.imagePath ??
      `${toSnakeCase(productDetails?.store?.storeName ?? productDetails?.storeId ?? '')}/${toSnakeCase(productDetails?.name ?? '')}`)
    : '';
  return {
    name: productDetails?.name ?? '',
    description: productDetails?.description ?? '',
    actualPrice: productDetails?.actualPrice ?? '',
    discountPrice: productDetails?.discountPrice ?? '',
    category: null,
    images,
    status: (Boolean(productDetails?.isOutOfStock || productDetails?.status === 'outofstock')
      ? 'outofstock'
      : Boolean(productDetails?.isSoldOut || productDetails?.status === 'soldout')
        ? 'soldout'
        : 'instock') as 'outofstock' | 'soldout' | 'instock',
    isSecondHand: productDetails?.isSecondHand ?? false,
    isActive: productDetails?.isActive ?? true,
    isSoldOut: Boolean(productDetails?.isSoldOut || productDetails?.status === 'soldout'),
    isOutOfStock: Boolean(productDetails?.isOutOfStock || productDetails?.status === 'outofstock'),
    storeId: productDetails?.store?.id ?? storeDetails?.id ?? '',
    store: (productDetails?.store ?? storeDetails) as any,
    userId: productDetails?.store?.userId ?? storeDetails?.userId ?? '',
    imagePath,
    city: (productDetails as any)?.city ?? productDetails?.store?.city ?? storeDetails?.city ?? '',
    state: (productDetails as any)?.state ?? productDetails?.store?.state ?? storeDetails?.state ?? '',
    nameLower: (productDetails?.name ?? '').toLowerCase(),
    subcategoryIds: productDetails?.subcategoryIds ?? [],
    unit: productDetails?.unit ?? 'pcs',
    unitValue: productDetails?.unitValue ?? 1,
    sizes: (productDetails && Array.isArray(productDetails.sizes)) ? productDetails.sizes : [],
    weightOptions: (productDetails && Array.isArray(productDetails.weightOptions)) ? productDetails.weightOptions : [],
  };
};
