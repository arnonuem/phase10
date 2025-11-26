# Nutze ein leichtgewichtiges Node Image
FROM node:18-alpine

# Arbeitsverzeichnis im Container
WORKDIR /app

# Abhängigkeiten kopieren und installieren
COPY package*.json ./
RUN npm install

# Restlichen Code kopieren
COPY . .

# Port für Vite freigeben
EXPOSE 5173

# Starten mit Host-Flag, damit es aus dem Container erreichbar ist
CMD ["npm", "run", "dev", "--", "--host"]