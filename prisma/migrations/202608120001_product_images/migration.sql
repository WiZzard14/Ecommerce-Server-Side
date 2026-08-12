-- Product image gallery for production storefront media.
ALTER TABLE "products" ALTER COLUMN "imageUrl" TYPE VARCHAR(1000);
CREATE TABLE "product_images" (
  "id" UUID NOT NULL,
  "productId" UUID NOT NULL,
  "url" VARCHAR(1000) NOT NULL,
  "pathname" VARCHAR(1000),
  "altText" VARCHAR(180),
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_images_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "product_images_productId_isDeleted_sortOrder_idx"
  ON "product_images"("productId", "isDeleted", "sortOrder");
CREATE INDEX "product_images_productId_isPrimary_isDeleted_idx"
  ON "product_images"("productId", "isPrimary", "isDeleted");

ALTER TABLE "product_images"
  ADD CONSTRAINT "product_images_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
