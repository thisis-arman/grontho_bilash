
export type ProductType = "Physical" | "Digital";
export type ProductCondition = "New" | "Used" | "Like New" | "Digital Content";
export type StockStatus = "In Stock" | "Out of Stock" | "Pre-order";

export interface IPrice {
    basePrice: number;
    discountPrice: number;
    isNegotiable: boolean;
}

export interface IInventory {
    quantity: number;
    soldCount: number;
}

export interface IFulfillmentOptions {
    allowPickup: boolean;
    allowShipping: boolean;
    isDigitalDelivery: boolean;
}

export interface IDigitalDetails {
    downloadUrl?: string;
    fileType?: string;
    fileSize?: string;
    pages?: number;
}

export interface IBookMetadata {
    author?: string;
    publisher?: string;
    publicationYear?: number;
    isbn?: string;
    edition?: string;
    language?: string[];
}

export interface IAcademicMetadata {
    level?: string;
    faculty?: string;
    department?: string;
}

export interface IProduct {
    _id: string;
    seller: string;
    sku: string;
    title: string;
    slug: string;
    productType: ProductType;
    category: string;
    subcategory: string;

    academicMetadata?: IAcademicMetadata;

    price: IPrice;
    inventory: IInventory;
    condition: ProductCondition;

    description: string;
    images: string[];

    stockStatus: StockStatus;
    fulfillmentOptions: IFulfillmentOptions;
    digitalDetails?: IDigitalDetails;

    bookMetadata?: IBookMetadata;

    isPublished: boolean;
    isContactHidden: boolean;
    viewCount: number;
    location: string;
    area?: { division?: string; district: string; upazila?: string } | null;

    isDeleted: boolean;

    createdAt: Date;
    updatedAt: Date;

    // Virtuals
    estimatedShipping: number;
}


 
export interface TPaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
 
export interface TProductsResponse {
  data: IProduct[]; // your existing TProduct type
  meta: TPaginationMeta;
}
 
export interface TProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  productType?: "Physical" | "Digital";
  category?: string;
  condition?: string;
  sortBy?: "createdAt" | "price" | "viewCount" | "title";
  sortOrder?: "asc" | "desc";
  minPrice?: number;
  maxPrice?: number;
}
 