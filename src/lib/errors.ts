// Typed application errors so server actions can convert failures into safe results.
export class AppError extends Error {
  constructor(
    message: string,
    public code: string = "APP_ERROR",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to do that.") {
    super(message, "FORBIDDEN");
    this.name = "ForbiddenError";
  }
}

export class ValidationError extends AppError {
  constructor(message = "Please check the form and try again.") {
    super(message, "VALIDATION");
    this.name = "ValidationError";
  }
}

export class LimitError extends AppError {
  constructor(message = "You have reached your plan limit.") {
    super(message, "LIMIT");
    this.name = "LimitError";
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
