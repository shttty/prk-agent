export function hasResourceKey<T extends object>(resource: T, id: string): id is keyof T & string {
  return Object.hasOwn(resource, id);
}
