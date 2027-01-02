// The online audit must compare Actions with the same main revision throughout.
export function verifyMain(git,revision){
  const remote=git('ls-remote','--exit-code','origin','refs/heads/main').trim();
  if(remote!==revision+'\trefs/heads/main')
    throw Error('Remote main differs from the audit revision. Fetch origin main and retry.');
}
