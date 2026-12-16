# Single-image deploy: builds the web app and serves it from the API on one origin.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json* ./
COPY web/package.json web/
COPY server/package.json server/
RUN npm install
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
RUN npm prune --omit=dev
EXPOSE 4000
CMD ["sh", "-c", "npx -w server prisma migrate deploy && npm start"]
