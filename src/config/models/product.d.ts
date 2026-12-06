import {ImageSourcePropType} from 'react-native/types_generated/index';
import {IStoreTable} from './store';
import {ICategoryTable} from './category';

export interface IProductTable {
  id: string;
  storeId: string;
  store: IStoreTable;
  userId: string;
  name: string;
  nameLower: string;
  description: string;
  image: string | null;
  images: string[] | null;
  imagePath: string | null;
  actualPrice: string;
  discountPrice: string;
  // stockAccount: number;
  status: 'instock' | 'outofstock' | 'soldout';
  categoryId: string;
  category: ICategoryTable;
  isSecondHand: boolean;
  isActive: boolean;
  isSoldOut: boolean;
  isOutOfStock: boolean;
  createdAt: Date;
  updatedAt: Date;
  subcategoryIds?: string[];
  unit?: string;
  unitValue?: number;
  sizes?: string[];
  weightOptions?: string[] | any[];
  price?: string;
}

export interface IProduct extends IProductTable {
  store: IStoreTable;
  category: ICategoryTable;
}

export interface IProductFormValue
  extends Omit<
    IProductTable,
    'id' | 'createdAt' | 'updatedAt' | 'image' | 'categoryId' | 'images' | 'category'
  > {
  city: any;
  state: string | undefined;
  category: {
    value: ICategoryTable;
    name: string;
  } | null;
  images: ImageSourcePropType[];
}

export interface IProductRequestBody
  extends Omit<IProductTable, 'id' | 'createdAt' | 'updatedAt'> {}

export interface IGetProductsParams {
  storeId?: string;
  categoryId?: string;
  limit?: number;
  lastDoc?: any;
  isActive?: boolean;
  location?: string;
}

export interface IGetProductsResponse {
  products: IProductTable[];
  lastDoc: any;
  hasMore: boolean;
  total: number;
}

export interface IGetProductsWithDetailsResponse {
  products: IProduct[];
  lastDoc: any;
  hasMore: boolean;
  total: number;
}

export interface IProductCreateResponse {
  success: true;
  data: IProduct;
  productId: string;
  message: string;
}

export interface IProductUpdateResponse extends IProductCreateResponse {}
