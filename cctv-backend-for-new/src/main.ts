import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import * as bodyParser from 'body-parser';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Look for .env in project root or current working directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  // Allow up to 300 MB to accommodate large multi-image site submissions
  // (base64-encoded photos sent as JSON). Nginx is set to 200 MB so it never
  // rejects before this limit is reached.
  app.use(bodyParser.json({ limit: '300mb' }));
  app.use(bodyParser.urlencoded({ limit: '300mb', extended: true }));
  // Enable CORS for everyone and expose download headers
  app.enableCors({
    origin: true,
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Accept,Authorization,X-Requested-With,Origin',
    exposedHeaders: [
      'Content-Disposition',
      'X-Reports-Generated',
      'X-Reports-Failed',
    ],
  });

  // Activate the class-validator decorators declared on DTOs.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
    }),
  );

  const port = process.env.PORT || 3000;
  // Listen on all network interfaces (IPv4 0.0.0.0) so devices on the local network can connect
  await app.listen(port, '0.0.0.0');
  console.log(
    `Backend server is running on http://0.0.0.0:${port} (LAN accessible at http://192.168.1.196:${port})`,
  );
}
bootstrap();
