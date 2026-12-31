// Self-host fontu Material Icons. Import CSS z pliku JS (nie z SCSS @import —
// Dart Sass traktuje @import "*.css" jako pass-through i nie rozwiązuje url()
// do woff2). W boot Vite inline'uje CSS i przepisuje ścieżkę fontu na asset.
// Powód self-hostu: @quasar/extras v2 + app-vite v3 RC nie wstrzykują fontu
// przez quasar.config `extras`. Self-host działa offline (PWA / App Store).
import "material-icons/iconfont/material-icons.css";
