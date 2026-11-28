export interface UserRegisteredEvent {
  type: "REGISTERED";
  userId: string;
  name: string;
  email: string;
  occurredAt: Date;
}

export interface UserLoggedInEvent {
  type: "LOGGED_IN";
  userId: string;
  occurredAt: Date;
}

export type AuthDomainEvent = UserRegisteredEvent | UserLoggedInEvent;
