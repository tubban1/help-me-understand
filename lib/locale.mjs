// Conversation language is authored on the work. Browser locale is only a fallback for the shell.
export function languageOf(tag){
 return String(tag??"").toLowerCase().split(/[-_]/)[0];
}
export function uiText(language,en,zh,de,fr){
 return ({en,zh,de,fr})[languageOf(language)]??en;
}
