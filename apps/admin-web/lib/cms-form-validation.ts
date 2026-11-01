export function applyCmsFormValidation(target: EventTarget | null, requiredMessage: string, emailMessage: string) {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  const message = target.validity.valueMissing
    ? requiredMessage
    : target.validity.typeMismatch
      ? emailMessage
      : '';
  target.setCustomValidity(message);
}

export function clearCmsFormValidation(target: EventTarget | null) {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) target.setCustomValidity('');
}
