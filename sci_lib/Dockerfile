FROM node:20-alpine

WORKDIR /app

COPY sci_lib/package*.json /app/
RUN npm install

COPY sci_lib /app

EXPOSE 3000

CMD ["npm", "start"]
