FROM ubuntu 

RUN apt-get update
RUN apt-get install -y curl ca-certificates gnupg
RUN curl -fsSL https://deb.nodesource.com/setup_24.x | bash - 
RUN apt-get install -y nodejs

WORKDIR /app

COPY package*.json package*.json

RUN npm install

COPY /src /src

ENTRYPOINT [ "node", "/src/index.js" ]