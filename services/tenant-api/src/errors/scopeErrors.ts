/** Thrown when a manager attempts to act outside their team / department scope. */
export class ManagerScopeError extends Error {
  override readonly name = 'ManagerScopeError';
  constructor(message = 'You do not have permission to act on this record') {
    super(message);
  }
}

export class JobNotAcceptingApplicationsError extends Error {
  override readonly name = 'JobNotAcceptingApplicationsError';
  constructor() {
    super('Job not found or not accepting applications');
  }
}
