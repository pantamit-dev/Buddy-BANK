FROM node:22-slim

ENV NODE_ENV=production \
    PORT=8080

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY server.mjs ./

EXPOSE 8080

CMD ["node", "server.mjs"]
