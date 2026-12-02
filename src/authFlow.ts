let signupInProgress = false;

export function setSignupInProgress(value: boolean): void {
  signupInProgress = value;
}

export function isSignupInProgress(): boolean {
  return signupInProgress;
}
