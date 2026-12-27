FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm test && npm run eval

FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node . .
COPY --from=build --chown=node:node /build/public ./public
ENV HOST=0.0.0.0 PORT=3000 DB_PATH=/data/desk.sqlite
RUN mkdir /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
CMD ["node","server.mjs"]
