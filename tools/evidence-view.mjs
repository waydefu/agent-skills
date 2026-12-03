// Conservative projection inspired by https://github.com/Supersynergy/agent-token-saver/blob/593149c3cd48b2c89fdd7ff6433c72a5df529378/docs/RTK.md. Caller retains raw bytes separately; this helper does not execute commands or write logs.
export function evidenceView({raw,exitCode,required=[],contract="complete",candidate=null}){
  if(typeof raw!=="string"||!Number.isInteger(exitCode)||!Array.isArray(required)||required.some(x=>typeof x!=="string"||!x.length)||!["complete","literal-presence"].includes(contract)||!(candidate===null||typeof candidate==="string"))throw new TypeError("invalid evidence input");
  const fallback=reason=>({view:raw,exitCode,selected:"raw",reason,complete:true});
  if(contract!=="literal-presence"||!required.length||candidate===null)return fallback("full evidence required");
  if(exitCode!==0)return fallback("failed check requires raw evidence");
  if(!required.every(x=>raw.includes(x)))return fallback("required literal missing from raw");
  if(candidate.length>=raw.length)return fallback("no reduction");
  if(!required.every(x=>candidate.includes(x)))return fallback("required literal lost");
  // Restrict candidate to exact complete lines in original order, including duplicates.
  const original=raw.split("\n");let at=0;
  for(const line of candidate.split("\n")){while(at<original.length&&original[at]!==line)at++;if(at===original.length)return fallback("candidate is not an ordered exact line projection");at++;}
  return {view:candidate,exitCode,selected:"projection",reason:"declared literal-presence contract only",complete:false};
}
