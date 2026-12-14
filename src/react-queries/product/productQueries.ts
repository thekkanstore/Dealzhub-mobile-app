import {useMutation, useInfiniteQuery, useQuery, useQueryClient} from '@tanstack/react-query';
import {errorHandler} from '../../utils/common/toastUtils';
import {
  IGetProductsParams,
  IProduct,
  IProductCreateResponse,
  IProductRequestBody,
  IProductUpdateResponse,
} from '../../config/models/product';
import {
  createNewProduct,
  getProductsList,
  getProductsListWithDetails,
  getAllStoreProducts,
  getProductById,
  updateProductDetails,
  updateProductStatus,
  deleteProduct,
  searchProductsByName,
} from '../../services/firestore/productFirestoreService';
import {useAddCategoriesToStore} from '../store/storeQueries';
import {getStoreById} from '../../services/firestore/storeFirestoreService';
import {getCategoryById} from '../../services/firestore/categoryFirestoreService';

export const useAddNewProduct = () => {
  const {mutateAsync} = useAddCategoriesToStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['createNewProduct'],
    mutationFn: async (payload: IProductRequestBody) => {
      try {
        const data = await createNewProduct({...payload});
        await mutateAsync([payload.categoryId]);
        return data as IProductCreateResponse;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    onSuccess: data => {
      queryClient.invalidateQueries({queryKey: ['getProductsList']});
      queryClient.invalidateQueries({queryKey: ['getAllStoreProducts']});
      queryClient.invalidateQueries({queryKey: ['getProductById', data.productId]});
    },
    onError: error => {
      errorHandler(error);
    },
  });
};

export const useUpdateProductStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateProduct'],
    mutationFn: async (payload: {id: string; isActive: boolean}) => {
      try {
        const data = await updateProductStatus(payload?.id, payload.isActive);
        return data as IProductUpdateResponse;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    onSuccess: data => {
      queryClient.invalidateQueries({queryKey: ['getProductsList']});
      queryClient.invalidateQueries({queryKey: ['getAllStoreProducts']});
      queryClient.invalidateQueries({queryKey: ['getProductById', data.productId]});
    },
    onError: error => {
      errorHandler(error);
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['deleteProduct'],
    mutationFn: async (payload: {id: string}) => {
      try {
        const data = await deleteProduct(payload.id);
        return data;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['getProductsList']});
      queryClient.invalidateQueries({queryKey: ['getAllStoreProducts']});
    },
    onError: error => {
      errorHandler(error);
    },
  });
};

export const useUpdateProduct = () => {
  const {mutateAsync} = useAddCategoriesToStore();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['updateProduct'],
    mutationFn: async (payload: IProductRequestBody & {id: string}) => {
      try {
        const data = await updateProductDetails(payload?.id, {...payload});
        await mutateAsync([payload.categoryId]);
        return data as IProductUpdateResponse;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    onSuccess: data => {
      queryClient.invalidateQueries({queryKey: ['getProductsList']});
      queryClient.invalidateQueries({queryKey: ['getAllStoreProducts']});
      queryClient.invalidateQueries({queryKey: ['getProductById', data.productId]});
    },
    onError: error => {
      errorHandler(error);
    },
  });
};

export const useGetProductsList = ({
  storeId,
  categoryId,
  limit = 20,
  isActive,
  location,
}: IGetProductsParams) => {
  const query = useInfiniteQuery({
    queryKey: ['getProductsList', storeId, categoryId, location],
    queryFn: async ({pageParam}) => {
      try {
        const data = await getProductsListWithDetails({
          storeId,
          categoryId,
          limit,
          lastDoc: pageParam,
          isActive,
          location,
        });
        return data;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    getNextPageParam: lastPage => {
      return lastPage.hasMore ? lastPage.lastDoc : undefined;
    },
    initialPageParam: undefined,
  });

  // Handle errors separately
  if (query.error) {
    errorHandler(query.error);
  }

  return query;
};

export const useGetProductById = (productId: string) => {
  return useQuery({
    queryKey: ['getProductById', productId],
    queryFn: async () => {
      try {
        const data = await getProductById(productId);
        if (data) {
          const [storeData, categoriesData] = await Promise.all([
            getStoreById(data.storeId),
            getCategoryById(data.categoryId),
          ]);
          if (storeData) {
            data.store = storeData;
          }
          if (categoriesData) {
            data.category = categoriesData;
          }
        }
        return data;
      } catch (error) {
        return Promise.reject(error);
      }
    },
    enabled: !!productId,
  });
};

export const useGetAllStoreProducts = (storeId?: string, enabled = true) => {
  return useQuery({
    queryKey: ['getAllStoreProducts', storeId],
    queryFn: () => getAllStoreProducts(storeId ?? ''),
    enabled: Boolean(storeId) && enabled,
    staleTime: 60 * 1000,
  });
};

export const useGetSearchProductList = () => {
  return useMutation({
    mutationKey: ['updateProduct'],
    mutationFn: async (payload: {productName: string}) => {
      try {
        const data = await searchProductsByName(payload?.productName?.toLowerCase() ?? '');
        return data as IProduct[];
      } catch (error) {
        return Promise.reject(error);
      }
    },
    onError: error => {
      errorHandler(error);
    },
  });
};
