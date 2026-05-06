FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared-types ./packages/shared-types
COPY apps/backend ./apps/backend

RUN node -e "const fs=require('fs'); const pkg=require('./package.json'); pkg.workspaces=['apps/backend','packages/shared-types']; fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2));"
RUN npm install
RUN npm run build --workspace @sumauma-pdv/shared-types
RUN npm run build --workspace backend

FROM node:20-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared-types/package.json ./packages/shared-types/package.json
COPY apps/backend/package.json ./apps/backend/package.json
COPY --from=build /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=build /app/apps/backend/dist ./apps/backend/dist

RUN node -e "const fs=require('fs'); const pkg=require('./package.json'); pkg.workspaces=['apps/backend','packages/shared-types']; fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2));"
RUN node -e "const fs=require('fs'); const pkg=require('./packages/shared-types/package.json'); pkg.main='dist/index.js'; pkg.types='dist/index.d.ts'; fs.writeFileSync('./packages/shared-types/package.json', JSON.stringify(pkg, null, 2));"
RUN npm install --omit=dev

EXPOSE 3333

CMD ["node", "apps/backend/dist/server.js"]
