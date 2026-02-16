export class ApiResponse {
  static success(
    data: any,
    message = 'Success',
    statusCode = 200,
  ) {
    return {
      statusCode,
      message,
      data,
    };
  }

  static error(
    message: string,
    statusCode: number,
    error = 'Bad Request',
  ) {
    return {
      statusCode,
      message,
      error,
    };
  }
}
