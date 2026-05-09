FROM node:22-slim

# better-sqlite3 requires build tools
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src/bot ./src/bot

ENV DB_PATH=/app/data/moscvichka.db
RUN mkdir -p /app/data

CMD ["npx", "tsx", "src/bot/index.ts"]
