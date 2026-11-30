# Node.js Dockerfile for React Frontend
FROM node:22-alpine AS build

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci

# Copy frontend source
COPY . .

# Build Vite distribution
RUN npm run build

# Production server using lightweight Caddy or nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html

# Expose frontend port
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
