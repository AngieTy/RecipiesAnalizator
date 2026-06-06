// Faza rdzenia działa bez auth — jeden seedowany użytkownik (prisma/seed.ts, id=1).
// Gdy wejdzie JWT: plugin auth ustawi `request.user`, a ta stała zniknie na rzecz
// `request.user.id`. To jedyne miejsce na ścieżce zapisu, które wtedy się zmieni.
export const CURRENT_USER_ID = 1;
