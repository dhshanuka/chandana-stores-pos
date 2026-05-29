import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required'),
  category: z.string().trim().min(1, 'Category is required'),
  getting_price: z.preprocess(
    (val) => (val === '' || isNaN(Number(val)) ? 0 : Number(val)),
    z.number().positive('Wholesale price must be a positive number')
  ),
  selling_price: z.preprocess(
    (val) => (val === '' || isNaN(Number(val)) ? 0 : Number(val)),
    z.number().positive('Retail price must be a positive number')
  ),
  stock_quantity: z.preprocess(
    (val) => (val === '' || isNaN(Number(val)) ? -1 : Number(val)),
    z.number().int('Stock quantity must be a whole number').nonnegative('Stock quantity cannot be negative')
  ),
  status: z.enum(['active', 'archived']).default('active'),
  created_date: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : new Date(val as string)),
    z.date().nullable().optional()
  ),
  expiry_date: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : new Date(val as string)),
    z.date().nullable().optional()
  ),
  weight_g: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
    z.number().positive('Weight must be a positive number').nullable().optional()
  ),
}).refine((data) => data.selling_price >= data.getting_price, {
  message: 'Retail price cannot be less than wholesale price',
  path: ['selling_price'],
}).refine((data) => {
  if (data.created_date && data.expiry_date) {
    return data.expiry_date >= data.created_date;
  }
  return true;
}, {
  message: 'Expiry date cannot be before creation/manufactured date',
  path: ['expiry_date'],
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1, 'Service name is required'),
  price: z.preprocess(
    (val) => (val === '' || isNaN(Number(val)) ? 0 : Number(val)),
    z.number().positive('Price must be a positive number')
  ),
  duration: z.preprocess(
    (val) => (val === '' || isNaN(Number(val)) ? 0 : Number(val)),
    z.number().int('Duration must be a whole number').positive('Duration must be at least 1 minute')
  ),
  description: z.string().trim().min(1, 'Description is required'),
});
