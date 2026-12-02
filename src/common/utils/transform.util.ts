import { ClassConstructor, plainToInstance } from 'class-transformer';

export function toDto<T, V>(
  dtoClass: ClassConstructor<T>,
  plainObject: V[],
): T[];

export function toDto<T, V>(dtoClass: ClassConstructor<T>, plainObject: V): T;

export function toDto<T, V>(
  dtoClass: ClassConstructor<T>,
  plainObject: V | V[],
): T | T[] {
  return plainToInstance(dtoClass, plainObject, {
    excludeExtraneousValues: true,
  });
}
