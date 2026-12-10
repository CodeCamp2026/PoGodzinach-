/** Widok operatora jest tylko dla tej roli; backend i tak sprawdza ją sam. */
export const canUseOperatorScreen = (systemRole: string): boolean => systemRole === 'SCHOOL_OPERATOR';
