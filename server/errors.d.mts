export class HttpError extends Error {
  constructor(status: number, message: string)
  status: number
}
export function check(condition: unknown, message: string, status?: number): asserts condition
