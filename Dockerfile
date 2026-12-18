FROM node:26-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . . 
RUN npm run build
ENV NODE_ENV=prodcution
EXPOSE 4000
CMD ["node","dist/main"]