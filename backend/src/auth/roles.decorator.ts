import { SetMetadata } from '@nestjs/common';

// Declara qué roles pueden usar un endpoint, por ejemplo @Roles('ADMINISTRADOR').
export const Roles = (...roles: string[]) => SetMetadata('roles', roles);
