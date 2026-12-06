import express from 'express';
import path from 'path';

/**
 * Static-file serving and view-dir configuration.
 *
 * Mounts hashed JS/CSS/image assets with long cache headers, the
 * sandboxed /uploads tree (A-17: uploaded HTML/SVG cannot execute script
 * in the site origin), and the remaining public/ directory. Returns the
 * i18next backend loadPath for the environment.
 */
export function configureStaticFiles(app: express.Application, rootDir: string, isProduction: boolean): string {
  // Static file serving — after helmet so assets also carry security headers
  app.use(
    '/javascripts',
    express.static(path.join(rootDir, 'public/javascripts'), {
      maxAge: isProduction ? '1h' : 0,
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        if (/\.[a-f0-9]{12}\.js$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  app.use(
    '/stylesheets',
    express.static(path.join(rootDir, 'public/stylesheets'), {
      maxAge: isProduction ? '1h' : 0,
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        if (/\.[a-f0-9]{12}\.css$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      },
    }),
  );
  app.use(
    '/images',
    express.static(path.join(rootDir, 'public/images'), {
      maxAge: isProduction ? '1d' : 0,
      etag: true,
      lastModified: true,
    }),
  );

  // A-17: locally stored uploads. When MEDIA_BASE_URL points at a
  // dedicated (cookieless) media origin, the app origin does not serve
  // /uploads at all. Otherwise serve them sandboxed so uploaded HTML/SVG
  // cannot execute script in the site's origin.
  if (!process.env.MEDIA_BASE_URL) {
    app.use(
      '/uploads',
      express.static(path.join(rootDir, 'public/uploads'), {
        maxAge: isProduction ? '1d' : 0,
        etag: true,
        setHeaders: res => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Content-Security-Policy', 'sandbox');
        },
      }),
    );
  }

  app.set('views', path.join(rootDir, 'web'));
  if (isProduction) {
    app.use(
      express.static(path.join(rootDir, 'public'), {
        maxAge: '1d',
        etag: true,
      }),
    );
    return path.join(rootDir, 'locales/{{lng}}/{{ns}}.json');
  }
  app.use(express.static(path.join(rootDir, 'public')));
  return rootDir + '/locales/{{lng}}/{{ns}}.json';
}
