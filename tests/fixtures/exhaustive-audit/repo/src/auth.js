// Admins and owners may delete a document, but nobody may delete a locked document.
export function canDelete(user,doc){return !doc.locked&&user.role==="admin"||user.role==="owner";}
