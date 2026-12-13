from __future__ import annotations

from html import escape
from pathlib import Path

from app.config import PRODUCTS_STATIC_DIR


SILHOUETTES: dict[str, str] = {
    "jacket": """
        <path d="M132 82 L166 64 L200 76 L234 64 L268 82 L310 142 L278 164 L256 134 L256 264 L144 264 L144 134 L122 164 L90 142 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M166 64 L200 108 L234 64" fill="none" stroke="{stroke}" stroke-width="2.5" stroke-linejoin="round"/>
        <line x1="200" y1="108" x2="200" y2="264" stroke="{stroke}" stroke-width="2" stroke-opacity="0.55"/>
        <rect x="155" y="182" width="32" height="36" rx="4" fill="{accent}" fill-opacity="0.22" stroke="{stroke}" stroke-width="1.8"/>
        <rect x="213" y="182" width="32" height="36" rx="4" fill="{accent}" fill-opacity="0.22" stroke="{stroke}" stroke-width="1.8"/>
    """,
    "trench": """
        <path d="M138 74 L168 60 L200 72 L232 60 L262 74 L302 136 L274 156 L254 128 L266 280 L134 280 L146 128 L126 156 L98 136 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M168 60 L200 120 L232 60" fill="{accent}" fill-opacity="0.18" stroke="{stroke}" stroke-width="2.2"/>
        <rect x="142" y="176" width="116" height="12" rx="3" fill="{stroke}" fill-opacity="0.72"/>
        <rect x="191" y="173" width="18" height="18" rx="3" fill="none" stroke="{accent}" stroke-width="2.5"/>
    """,
    "knit": """
        <path d="M132 82 L166 68 Q200 90 234 68 L268 82 L310 150 L280 168 L254 134 L252 260 L148 260 L146 134 L120 168 L90 150 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M166 68 Q200 94 234 68" fill="none" stroke="{stroke}" stroke-width="5" stroke-linecap="round"/>
        <line x1="148" y1="244" x2="252" y2="244" stroke="{stroke}" stroke-width="2.5" stroke-opacity="0.45"/>
        <path d="M222 126 C222 118 232 116 235 123 C238 116 248 118 248 126 C248 134 235 142 235 142 C235 142 222 134 222 126 Z"
              fill="#C83E37" fill-opacity="0.9"/>
    """,
    "tshirt": """
        <path d="M134 86 L168 72 Q200 94 232 72 L266 86 L304 128 L276 154 L254 134 L254 264 L146 264 L146 134 L124 154 L96 128 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M168 72 Q200 98 232 72" fill="none" stroke="{stroke}" stroke-width="4"/>
        <line x1="146" y1="252" x2="254" y2="252" stroke="{stroke}" stroke-width="1.5" stroke-dasharray="4 3" stroke-opacity="0.5"/>
    """,
    "shirt": """
        <path d="M134 80 L170 62 L200 76 L230 62 L266 80 L306 146 L278 164 L254 132 L254 266 L146 266 L146 132 L122 164 L94 146 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="170,62 200,96 180,104" fill="{accent}" fill-opacity="0.22" stroke="{stroke}" stroke-width="2"/>
        <polygon points="230,62 200,96 220,104" fill="{accent}" fill-opacity="0.22" stroke="{stroke}" stroke-width="2"/>
        <line x1="200" y1="96" x2="200" y2="266" stroke="{stroke}" stroke-width="1.8" stroke-opacity="0.55"/>
        <circle cx="200" cy="128" r="2.6" fill="{stroke}"/>
        <circle cx="200" cy="162" r="2.6" fill="{stroke}"/>
        <circle cx="200" cy="196" r="2.6" fill="{stroke}"/>
        <circle cx="200" cy="230" r="2.6" fill="{stroke}"/>
    """,
    "hoodie": """
        <path d="M158 78 Q200 42 242 78 L270 90 L312 152 L282 170 L256 136 L254 264 L146 264 L144 136 L118 170 L88 152 L130 90 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M172 80 Q200 108 228 80" fill="none" stroke="{stroke}" stroke-width="3"/>
        <line x1="188" y1="92" x2="184" y2="132" stroke="{stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="212" y1="92" x2="216" y2="132" stroke="{stroke}" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M168 198 L232 198 L242 238 L158 238 Z" fill="{accent}" fill-opacity="0.18" stroke="{stroke}" stroke-width="2"/>
    """,
    "dress": """
        <path d="M162 72 L182 62 Q200 84 218 62 L238 72 L248 134 L274 274 Q200 286 126 274 L152 134 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M152 146 Q200 162 248 146" fill="none" stroke="{accent}" stroke-width="2.4" stroke-opacity="0.65"/>
        <path d="M164 188 Q202 204 252 184" fill="none" stroke="{stroke}" stroke-width="1.6" stroke-opacity="0.35"/>
    """,
    "pants": """
        <path d="M148 70 L252 70 L264 274 L214 274 L200 150 L186 274 L136 274 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <line x1="148" y1="92" x2="252" y2="92" stroke="{stroke}" stroke-width="2.4" stroke-opacity="0.6"/>
        <line x1="200" y1="70" x2="200" y2="138" stroke="{stroke}" stroke-width="2" stroke-opacity="0.55"/>
        <path d="M150 96 Q172 114 150 130" fill="none" stroke="{stroke}" stroke-width="2" stroke-opacity="0.5"/>
        <path d="M250 96 Q228 114 250 130" fill="none" stroke="{stroke}" stroke-width="2" stroke-opacity="0.5"/>
    """,
    "sneaker": """
        <path d="M74 224 C74 198 92 174 114 152 L148 122 C160 136 178 146 202 142 L238 156 C272 168 318 184 328 210 L328 232 L74 232 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="70" y="226" width="262" height="22" rx="10" fill="#F8F7F4" stroke="{stroke}" stroke-width="2.8"/>
        <path d="M174 162 L214 198 L244 168" fill="none" stroke="{accent}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <line x1="204" y1="146" x2="220" y2="156" stroke="{stroke}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="220" y1="152" x2="236" y2="162" stroke="{stroke}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="236" y1="160" x2="252" y2="170" stroke="{stroke}" stroke-width="2.4" stroke-linecap="round"/>
    """,
    "boot": """
        <path d="M106 86 L186 86 L194 162 C230 176 292 184 316 212 L316 236 L98 236 L106 86 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <rect x="128" y="106" width="38" height="72" rx="16" fill="{stroke}" fill-opacity="0.22" stroke="{stroke}" stroke-width="2"/>
        <path d="M94 234 L320 234 L320 250 L182 250 L170 258 L94 258 Z" fill="#27272A" stroke="{stroke}" stroke-width="2.5"/>
    """,
    "derby": """
        <path d="M84 226 C84 196 100 160 126 144 C144 156 168 158 190 144 L244 172 C278 184 314 192 322 216 L322 232 L84 232 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M80 230 L326 230 L326 248 L178 248 L168 256 L80 256 Z" fill="#1F1F23" stroke="{stroke}" stroke-width="2.5"/>
        <path d="M230 182 Q266 196 298 214" fill="none" stroke="{accent}" stroke-width="2.6" stroke-dasharray="5 3"/>
        <line x1="194" y1="154" x2="212" y2="168" stroke="{accent}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="208" y1="162" x2="226" y2="176" stroke="{accent}" stroke-width="2.5" stroke-linecap="round"/>
    """,
    "trail": """
        <path d="M72 222 C74 190 96 164 122 142 L154 128 C172 144 192 144 212 138 L256 162 C292 178 320 190 328 214 L328 228 L72 228 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M68 226 L332 226 L326 250 L306 244 L290 252 L272 244 L254 252 L236 244 L218 252 L200 244 L182 252 L164 244 L146 252 L128 244 L110 252 L92 244 L74 252 Z"
              fill="#27272A" stroke="{stroke}" stroke-width="2"/>
        <path d="M128 192 L188 164 L228 202 L278 186" fill="none" stroke="{accent}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    """,
    "loafer": """
        <path d="M84 226 C84 196 102 168 128 156 C148 174 176 174 196 156 L248 176 C284 186 318 194 324 218 L324 232 L84 232 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="3" stroke-linejoin="round"/>
        <path d="M196 164 L222 174 L212 204 L186 194 Z" fill="{accent}" fill-opacity="0.32" stroke="{stroke}" stroke-width="2"/>
        <ellipse cx="204" cy="184" rx="5" ry="9" transform="rotate(20 204 184)" fill="#F8F7F4" fill-opacity="0.85"/>
        <path d="M80 230 L328 230 L328 244 L176 244 L166 254 L80 254 Z" fill="#1C1917" stroke="{stroke}" stroke-width="2.5"/>
    """,
    "sandal": """
        <path d="M78 228 L322 228 C328 228 330 242 318 246 L82 246 C72 246 70 228 78 228 Z"
              fill="#D4A373" stroke="{stroke}" stroke-width="2.8"/>
        <path d="M98 228 C100 182 128 150 162 154 L172 172 C148 172 126 196 124 228 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M192 228 C206 184 248 174 282 192 L274 228 Z"
              fill="url(#garmentGrad)" stroke="{stroke}" stroke-width="2.8" stroke-linejoin="round"/>
        <path d="M148 164 L236 194" fill="none" stroke="{accent}" stroke-width="8" stroke-linecap="round"/>
        <circle cx="152" cy="166" r="5" fill="#F8F7F4" stroke="{stroke}" stroke-width="2"/>
    """,
}


def generate_product_svg(
    slug: str,
    silhouette_key: str,
    brand: str,
    category: str,
    primary_hex: str,
    accent_hex: str,
) -> str:
    """Create a crisp editorial studio SVG for a seeded product and return its public static URL."""
    filename = f"{slug}.svg"
    target_path: Path = PRODUCTS_STATIC_DIR / filename

    is_light = primary_hex.upper() in {"#F8F6F0", "#F5F5F4", "#F3EDE2", "#EAE4D6", "#FFFFFF", "#D6C7B2"}
    stroke_color = "#27272A" if is_light else "#18181B"
    bg_start = "#F6F4EF"
    bg_end = "#ECE8DF"

    body = SILHOUETTES.get(silhouette_key, SILHOUETTES["tshirt"]).format(
        stroke=stroke_color,
        accent=accent_hex,
    )

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320" width="400" height="320" role="img" aria-label="{escape(brand)} - {escape(category)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{bg_start}"/>
      <stop offset="100%" stop-color="{bg_end}"/>
    </linearGradient>
    <linearGradient id="garmentGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{primary_hex}"/>
      <stop offset="100%" stop-color="{primary_hex}" stop-opacity="0.86"/>
    </linearGradient>
    <radialGradient id="floorShadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#18181B" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#18181B" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="320" fill="url(#bgGrad)"/>
  <circle cx="332" cy="56" r="76" fill="{accent_hex}" fill-opacity="0.09"/>
  <ellipse cx="200" cy="276" rx="110" ry="16" fill="url(#floorShadow)"/>
  {body}
  <text x="24" y="34" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" letter-spacing="1.6" fill="#52525B">{escape(brand.upper())}</text>
  <text x="24" y="300" font-family="system-ui, -apple-system, sans-serif" font-size="11" font-weight="500" fill="#71717A">{escape(category)}</text>
</svg>
"""
    target_path.write_text(svg, encoding="utf-8")
    return f"/static/products/{filename}"
