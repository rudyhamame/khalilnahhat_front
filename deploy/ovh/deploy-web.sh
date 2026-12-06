#!/usr/bin/env bash
# Runs on the OVH server (piped in by the GitHub workflow): activates an uploaded build of the site and
# restores the previous index.html if the public site does not serve the new build. Old hashed assets are kept
# so tabs that are already open keep working.
set -euo pipefail
SHA=${1:?commit sha}
ROOT=/srv/rh/projects/khalil-front
NEW=$ROOT/ci-dist/$SHA
[ -f "$NEW/index.html" ] || { echo "missing upload $NEW"; exit 1; }
# Include only growth: old hashed assets remain in the deployed website.
GROWTH=$(python3 - "$NEW" "$ROOT/dist" <<'PYUSAGE'
import os,sys
new,current=sys.argv[1:];growth=0
for folder,_,files in os.walk(new):
 for name in files:
  source=os.path.join(folder,name);target=os.path.join(current,os.path.relpath(source,new))
  if os.path.islink(source): continue
  growth+=os.path.getsize(source)-(os.path.getsize(target) if os.path.isfile(target) else 0)
print(max(0,growth))
PYUSAGE
)
if [ "$(docker exec deploy-rh-khalil-api-1 node -e 'console.log(Number(process.env.ECHO_STORAGE_LIMIT_BYTES)>0)')" = true ]; then
 STORAGE_LEASE=$(docker exec deploy-rh-khalil-api-1 node scripts/storage-deployment.cjs reserve "$GROWTH")
 trap 'docker exec deploy-rh-khalil-api-1 node scripts/storage-deployment.cjs release "$STORAGE_LEASE" >/dev/null 2>&1 || true' EXIT
fi
REL=$ROOT/releases/$(date -u +%Y%m%d-%H%M%S)-${SHA:0:8}
mkdir -p "$REL"; cp -p "$ROOT/dist/index.html" "$REL/previous-index.html"
rsync -a --exclude index.html --exclude deployment-info.json "$NEW/" "$ROOT/dist/"
install -m 664 "$NEW/index.html" "$ROOT/dist/index.html"   # last, so the page never points at files that are not there yet
ASSET=$(grep -o 'assets/index-[A-Za-z0-9_-]*\.js' "$NEW/index.html" | head -1)
for i in 1 2 3 4 5; do
  if curl -fsS -m 15 https://djkhalilnahhat.ca/ | grep -q "$ASSET"; then break; fi
  if [ "$i" = 5 ]; then echo "site does not serve $ASSET, restoring previous index.html"; install -m 664 "$REL/previous-index.html" "$ROOT/dist/index.html"; exit 1; fi
  sleep 3
done
# Publish the successful activation time atomically; failed releases keep the previous timestamp.
python3 - "$ROOT/dist" "$SHA" <<'PYDEPLOY'
import datetime,json,os,pathlib,sys,tempfile
root=pathlib.Path(sys.argv[1])
with tempfile.NamedTemporaryFile(mode='w',dir=root,prefix='.deployment-',delete=False) as handle:
 json.dump({'revision':sys.argv[2],'deployedAt':datetime.datetime.now(datetime.timezone.utc).isoformat()},handle)
 temp=pathlib.Path(handle.name)
temp.chmod(0o644)
os.replace(temp,root/'deployment-info.json')
PYDEPLOY
echo "deployed web $SHA ($ASSET)"
ls -dt "$ROOT"/ci-dist/*/ | tail -n +4 | xargs -r rm -rf   # keep the last 3 uploads
