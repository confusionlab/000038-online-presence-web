// Vertex shader - shared across materials
export const vertexShader = `
uniform float time;
varying vec2 vUv;
varying vec3 vPosition;
uniform vec2 pixels;
float PI = 3.141592653589793238;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`;

// Fragment shader for basic material
export const fragmentShader = `
uniform float time;
uniform float progress;
uniform sampler2D texture1;
uniform vec4 resolution;
varying vec2 vUv;
varying vec3 vPosition;
float PI = 3.141592653589793238;
void main() {
  gl_FragColor = vec4(vUv,0.0,1.);
}
`;

// FBO shader for watercolor simulation
export const fboShader = `
uniform float time;
uniform float progress;
uniform sampler2D tDiffuse;
uniform sampler2D tPrev;
uniform sampler2D tRepelMap;
uniform float repelStrength;
uniform float edgeStrength;
uniform float mapInfluence;
uniform float mapTextureAspectRatio;
uniform vec4 resolution;
varying vec2 vUv;
varying vec3 vPosition;
float PI = 3.141592653589793238;

float rand(vec2 n) {
    return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 ip = floor(p);
    vec2 u = fract(p);
    u = u*u*(3.0-2.0*u);
    float res = mix(
    mix(rand(ip), rand(ip+vec2(1.0, 0.0)), u.x), mix(rand(ip+vec2(0.0, 1.0)), rand(ip+vec2(1.0, 1.0)), u.x), u.y);
    return res*res;
}

float fbm(vec2 x, int numOctaves) {
    float v = 0.0;
    float a = 0.5;
    vec2 shift = vec2(100);
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.50));
    for (int i = 0; i < numOctaves; ++i) {
        v += a * noise(x);
        x = rot * x * 2.0 + shift;
        a *= 0.5;
    }
    return v;
}

float intensityFromColor(vec4 c) {
    return 1.0 - (c.r + c.g + c.b) / 3.0;
}

float sampleIntensity(sampler2D tex, vec2 uv) {
    return intensityFromColor(texture2D(tex, uv));
}

float blendDarken(float base, float blend) {
    return min(blend, base);
}

vec3 blendDarken(vec3 base, vec3 blend) {
    return vec3(blendDarken(base.r, blend.r), blendDarken(base.g, blend.g), blendDarken(base.b, blend.b));
}

vec3 blendDarken(vec3 base, vec3 blend, float opacity) {
    return (blendDarken(base, blend) * opacity + base * (1.0 - opacity));
}

float hue2rgb(float f1, float f2, float hue) {
    if (hue < 0.0)
    hue += 1.0;
    else if (hue > 1.0)
    hue -= 1.0;
    float res;
    if ((6.0 * hue) < 1.0)
    res = f1 + (f2 - f1) * 6.0 * hue;
    else if ((2.0 * hue) < 1.0)
    res = f2;
    else if ((3.0 * hue) < 2.0)
    res = f1 + (f2 - f1) * ((2.0 / 3.0) - hue) * 6.0;
    else
    res = f1;
    return res;
}

vec3 hsl2rgb(vec3 hsl) {
    vec3 rgb;
    if (hsl.y == 0.0) {
        rgb = vec3(hsl.z);
    }
    else {
        float f2;
        if (hsl.z < 0.5)
        f2 = hsl.z * (1.0 + hsl.y);
        else
        f2 = hsl.z + hsl.y - hsl.y * hsl.z;
        float f1 = 2.0 * hsl.z - f2;
        rgb.r = hue2rgb(f1, f2, hsl.x + (1.0/3.0));
        rgb.g = hue2rgb(f1, f2, hsl.x);
        rgb.b = hue2rgb(f1, f2, hsl.x - (1.0/3.0));
    }
    return rgb;
}

vec3 hsl2rgb(float h, float s, float l) {
    return hsl2rgb(vec3(h, s, l));
}

vec3 bgColor = vec3(1.,1.,1.);

// Two-tone ink color palette
vec3 inkBlack = vec3(0.03, 0.03, 0.03);
vec3 inkGreen = vec3(0.08, 0.32, 0.13);
vec3 inkMint = vec3(0.25, 0.50, 0.40);
vec3 inkLightMint = vec3(0.55, 0.75, 0.65);
vec3 inkWhite = vec3(1.0, 1.0, 1.0);

vec3 getInkColor(float intensity) {
    if (intensity > 0.92) {
        float t = (intensity - 0.92) / 0.08;
        return mix(inkGreen, inkBlack, t);
    } else if (intensity > 0.85) {
        float t = (intensity - 0.85) / 0.07;
        return mix(inkMint, inkGreen, t);
    } else if (intensity > 0.3) {
        float t = (intensity - 0.3) / 0.55;
        return mix(inkLightMint, inkMint, t);
    } else {
        float t = intensity / 0.3;
        return mix(inkWhite, inkLightMint, t);
    }
}

void main() {
    vec4 color = texture2D(tDiffuse, vUv);
    vec4 prev = texture2D(tPrev, vUv);

    vec2 aspect = vec2(resolution.y/resolution.x, 1.);

    float baseDisp = 0.008;
    float secondDisp = 0.005;
    
    vec2 disp = fbm(vUv * 18.0 + time * 0.012, 3) * aspect * baseDisp;
    disp += vec2(
        fbm(vUv * 28.0 + vec2(time * 0.018, 0.0), 2),
        fbm(vUv * 28.0 + vec2(0.0, time * 0.018), 2)
    ) * aspect * secondDisp;
    
    float screenAspect = resolution.x / resolution.y;
    vec2 mapUV = vUv;
    
    if (screenAspect > mapTextureAspectRatio) {
        float scale = mapTextureAspectRatio / screenAspect;
        mapUV.y = (vUv.y - 0.5) * scale + 0.5;
    } else {
        float scale = screenAspect / mapTextureAspectRatio;
        mapUV.x = (vUv.x - 0.5) * scale + 0.5;
    }
    
    float turbulenceAmt = 0.004;
    float turbulenceSpeed = 0.04;
    mapUV.x += (fbm(vUv * 1.8 + time * turbulenceSpeed, 2) - 0.5) * turbulenceAmt;
    mapUV.y += (fbm(vUv * 1.8 + time * turbulenceSpeed * 0.8 + 100.0, 2) - 0.5) * turbulenceAmt;
    
    float repelHere = texture2D(tRepelMap, mapUV).r;
    
    float n1 = fbm(vUv * 45.0 + time * 0.035, 1);
    float n2 = fbm(vUv * 52.0 - time * 0.028, 1);
    float n3 = fbm(vUv * 38.0 + time * 0.042, 1);
    float n4 = fbm(vUv * 61.0 - time * 0.032, 1);
    
    vec2 dispR = disp * (0.8 + n1 * 0.5);
    vec2 dispL = disp * (0.8 + n2 * 0.5);
    vec2 dispU = disp * (0.8 + n3 * 0.5);
    vec2 dispD = disp * (0.8 + n4 * 0.5);

    float prevIntensity = intensityFromColor(prev);
    float i0 = prevIntensity;
    float i1 = sampleIntensity(tPrev, vUv + vec2(dispR.x, 0.0));
    float i2 = sampleIntensity(tPrev, vUv + vec2(-dispL.x, 0.0));
    float i3 = sampleIntensity(tPrev, vUv + vec2(0.0, dispU.y));
    float i4 = sampleIntensity(tPrev, vUv + vec2(0.0, -dispD.y));
    
    float diagScale = 0.707;
    vec2 dispDiag1 = disp * diagScale * (0.7 + n1 * 0.6);
    vec2 dispDiag2 = disp * diagScale * (0.7 + n2 * 0.6);
    vec2 dispDiag3 = disp * diagScale * (0.7 + n3 * 0.6);
    vec2 dispDiag4 = disp * diagScale * (0.7 + n4 * 0.6);
    
    float i5 = sampleIntensity(tPrev, vUv + vec2(dispDiag1.x, dispDiag1.y));
    float i6 = sampleIntensity(tPrev, vUv + vec2(-dispDiag2.x, dispDiag2.y));
    float i7 = sampleIntensity(tPrev, vUv + vec2(dispDiag3.x, -dispDiag3.y));
    float i8 = sampleIntensity(tPrev, vUv + vec2(-dispDiag4.x, -dispDiag4.y));
    
    float floodIntensity = max(max(max(i0, i1), max(i2, i3)), max(max(i4, i5), max(max(i6, i7), i8)));
    
    float decayMultiplierRaw = 15.0 * exp(-4.3 * repelHere);
    float decayMultiplier = mix(1.0, decayMultiplierRaw, mapInfluence);
    float spreadIntensity = floodIntensity * (1.0 - 0.007 * decayMultiplier);
    
    float propagationFactorRaw = 1.0 - exp(-repelHere * 20.0);
    float propagationFactor = mix(1.0, propagationFactorRaw, mapInfluence);
    spreadIntensity *= propagationFactor;
    
    float waterIntensity = mix(prevIntensity, spreadIntensity, 0.75);
    
    float newIntensity = max(waterIntensity, color.r);
    
    float grayValue = 1.0 - newIntensity;
    vec3 finalColor = vec3(grayValue);
    
    vec3 tintColor = getInkColor(newIntensity);
    
    float tintIntensity = 1.0 - (tintColor.r + tintColor.g + tintColor.b) / 3.0;
    
    vec3 normalizedTint = tintColor * (grayValue / max(1.0 - tintIntensity, 0.01));
    normalizedTint = clamp(normalizedTint, vec3(0.0), vec3(1.0));
    
    float tintAmount = 0.62;
    finalColor = mix(finalColor, normalizedTint, tintAmount * newIntensity);

    vec2 gradStep = aspect * 0.008;
    float inkLeft = sampleIntensity(tPrev, vUv - vec2(gradStep.x, 0.0));
    float inkRight = sampleIntensity(tPrev, vUv + vec2(gradStep.x, 0.0));
    float inkDown = sampleIntensity(tPrev, vUv - vec2(0.0, gradStep.y));
    float inkUp = sampleIntensity(tPrev, vUv + vec2(0.0, gradStep.y));
    
    vec2 inkGradient = vec2(inkRight - inkLeft, inkUp - inkDown);
    
    vec2 noiseDistort = inkGradient * 1.2 + color.r * 0.12 * normalize(inkGradient + vec2(0.001));
    
    vec2 noiseUV = vUv * 40.0 + noiseDistort;
    noiseUV += vec2(time * 0.015, time * 0.012);
    float inkNoise = fbm(noiseUV + sin(time * 0.02) * 0.5, 3);
    float inkNoise2 = fbm(noiseUV * 1.1 + cos(time * 0.018) * 0.4 + vec2(50.0), 2);
    inkNoise = mix(inkNoise, inkNoise2, 0.5 + 0.5 * sin(time * 0.025));
    inkNoise = clamp((inkNoise - 0.5) * 1.8 + 0.5, 0.0, 1.0);
    float inkPresence = 1.0 - (finalColor.r + finalColor.g + finalColor.b) / 3.0;
    vec3 noisyFinal = finalColor + inkNoise * inkPresence * 0.02;
    
    float ditherNoise = rand(vUv * 1000.0 + time) * 0.001;
    float fadeRate = 0.005 + ditherNoise;
    float fadeAdd = 0.0007 + ditherNoise * 0.3;

    gl_FragColor = vec4(
            min(bgColor, noisyFinal * (1.0 + fadeRate) + fadeAdd)
        ,1.);
}
`;

export const finalCompositeShader = `
uniform sampler2D tScene;
uniform sampler2D tPaper;
uniform sampler2D tIntro;
uniform float paperStrength;
uniform float introStrength;
uniform float introAspectRatio;
uniform float introReady;
uniform vec4 resolution;
varying vec2 vUv;

float blendMultiply(float base, float blend) {
  return base * blend;
}

vec3 blendMultiply(vec3 base, vec3 blend) {
  return vec3(
    blendMultiply(base.r, blend.r),
    blendMultiply(base.g, blend.g),
    blendMultiply(base.b, blend.b)
  );
}

vec3 blendMultiply(vec3 base, vec3 blend, float opacity) {
  return blendMultiply(base, blend) * opacity + base * (1.0 - opacity);
}

void main() {
  vec3 sceneColor = texture2D(tScene, vUv).rgb;
  vec2 paperUv = vUv * vec2(resolution.x / 680.0, resolution.y / 680.0);
  vec3 paperColor = texture2D(tPaper, paperUv).rgb;
  vec3 composed = blendMultiply(sceneColor, paperColor, paperStrength);

  if (introReady > 0.5 && introStrength > 0.001) {
    float introWidthPx = resolution.x <= 768.0
      ? min(420.0, resolution.x * 0.8)
      : min(560.0, resolution.x * 0.56);
    float introHeightPx = introWidthPx / max(introAspectRatio, 0.0001);
    float halfWidthNdc = (introWidthPx / resolution.x) * 0.5;
    float halfHeightNdc = (introHeightPx / resolution.y) * 0.5;

    vec2 center = vec2(0.5, 0.5);
    vec2 minBounds = center - vec2(halfWidthNdc, halfHeightNdc);
    vec2 maxBounds = center + vec2(halfWidthNdc, halfHeightNdc);

    bool inside = vUv.x >= minBounds.x && vUv.x <= maxBounds.x && vUv.y >= minBounds.y && vUv.y <= maxBounds.y;
    if (inside) {
      vec2 introUv = (vUv - minBounds) / max(maxBounds - minBounds, vec2(0.0001));
      vec3 introColor = texture2D(tIntro, clamp(introUv, 0.0, 1.0)).rgb;
      composed = blendMultiply(composed, introColor, introStrength);
    }
  }

  gl_FragColor = vec4(composed, 1.0);
}
`;

// Ink brush vertex shader with noise distortion
export const inkBrushVertexShader = `
uniform float time;

float rand(vec2 n) {
  return fract(sin(dot(n, vec2(12.9898, 4.1414))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 ip = floor(p);
  vec2 u = fract(p);
  u = u*u*(3.0-2.0*u);
  float res = mix(
    mix(rand(ip), rand(ip+vec2(1.0, 0.0)), u.x),
    mix(rand(ip+vec2(0.0, 1.0)), rand(ip+vec2(1.0, 1.0)), u.x), u.y);
  return res;
}

void main() {
  vec3 pos = position;
  float noiseVal = noise(pos.xy * 8.0 + time * 0.5) * 0.4;
  noiseVal += noise(pos.yz * 12.0 + time * 0.3) * 0.3;
  pos += normal * noiseVal * 0.15;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const inkBrushFragmentShader = `
void main() {
  gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
}
`;
