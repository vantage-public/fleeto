# syntax=docker/dockerfile:1
# The `fleeto` API with its web app on vantage-server:
#   docker build --build-arg API=fleeto -t fleeto .
ARG WEB_DEV=romaninsh/vantage-web-dev:1.20.2
ARG SERVER=romaninsh/vantage-server:1.20.2

# The built site is plain files, so this stage runs natively even when the image is for another platform.
FROM --platform=$BUILDPLATFORM ${WEB_DEV} AS web
ARG API
RUN test -n "$API" || { echo "pass --build-arg API=<name> (api/<name>.yaml)" >&2; exit 1; }
COPY --chown=node:node web/${API} /app
RUN node /opt/vantage/entrypoint/main.mjs build --out /app/out

FROM ${SERVER}
ARG API
# Where a browser reaches the API (files_route.base_url). The web app uses only the path of the
# upload URLs it gets, so this matters to other clients.
ARG API_PUBLIC_URL=https://fleeto.apps.vantage-ui.com
COPY application.yaml /app/project/application.yaml
COPY datasource /app/project/datasource
COPY table /app/project/table
COPY api /app/project/api
COPY action /app/project/action
COPY lib /app/project/lib
COPY workflow /app/project/workflow
# The Fleetio import (Python) and photo thumbnails (ImageMagick) need tools this image doesn't
# have, so on the hosted app they fail when called; the import runs from the desktop.
COPY scripts/fleetio scripts/thumbnail /app/project/scripts/
COPY --from=web /app/out /app/web
# This image is the hosted demo, so its sign-in page shows one button per demo account
# (docs/demo-accounts.md). An installation of your own leaves this line out.
COPY deploy/hosted-demo/settings.json /app/web/config/settings.json
ENV VANTAGE_API=${API} API_PUBLIC_URL=${API_PUBLIC_URL}
CMD ["--static", "/app/web"]
