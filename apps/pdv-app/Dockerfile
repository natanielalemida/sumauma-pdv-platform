FROM node:20-alpine AS build

WORKDIR /app
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/pdv-app ./apps/pdv-app

RUN node -e "const fs=require('fs'); const pkg=require('./package.json'); pkg.workspaces=['apps/pdv-app','packages/shared-types']; fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2));"
RUN npm install
RUN npm run build --workspace pdv-app

FROM nginx:1.27-alpine AS runtime

COPY apps/pdv-app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/pdv-app/dist /usr/share/nginx/html

EXPOSE 80
