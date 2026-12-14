const { z } = require('zod');
const { ROLE_VALUES } = require('../utils/permissions');

const registerSchema = {
  body: z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name cannot exceed 80 characters'),
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password cannot exceed 128 characters'),
    defaultRole: z.enum(ROLE_VALUES).optional(),
  }),
};

const loginSchema = {
  body: z.object({
    email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  }),
};

const updateProfileSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80, 'Name cannot exceed 80 characters').optional(),
      avatarUrl: z.string().trim().max(500, 'Avatar URL cannot exceed 500 characters').optional(),
    })
    .refine((data) => data.name !== undefined || data.avatarUrl !== undefined, {
      message: 'At least one profile field must be provided',
    }),
};

const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128, 'Password cannot exceed 128 characters'),
  }),
};

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
};
