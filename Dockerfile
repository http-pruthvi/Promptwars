# Stage 1: Build the Vite React App
FROM node:22-alpine AS build
WORKDIR /app

# Install dependencies and build
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Serve the Application
FROM node:22-alpine
WORKDIR /app

COPY --from=build /app/dist ./dist
COPY server.mjs ./

# Google Cloud Run dictates port 8080 by default
EXPOSE 8080

# GEMINI_API_KEY is supplied at run time, never at build time
CMD ["node", "server.mjs"]
