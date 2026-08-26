import zlib
import struct
import math
import os

def create_png(width, height, get_pixel):
    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)
    
    raw = bytearray()
    for y in range(height):
        raw.append(0) # Filter byte 0: None
        for x in range(width):
            r, g, b, a = get_pixel(x, y, width, height)
            raw.extend([int(r), int(g), int(b), int(a)])
            
    header = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
    idat = chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    iend = chunk(b'IEND', b'')
    return header + ihdr + idat + iend

def render_icon(x, y, w, h):
    # Normalized coords from -1.0 to 1.0
    nx = (x + 0.5) / w * 2.0 - 1.0
    ny = (y + 0.5) / h * 2.0 - 1.0
    
    # Background rounded rectangle (Squircle)
    corner_radius = 0.35
    ax = abs(nx)
    ay = abs(ny)
    dx = max(0.0, ax - (0.88 - corner_radius))
    dy = max(0.0, ay - (0.88 - corner_radius))
    box_dist = math.sqrt(dx*dx + dy*dy) - corner_radius
    
    if box_dist > 0.04:
        return (0, 0, 0, 0) # Transparent outside
    
    # Anti-aliasing alpha for box
    if box_dist > 0:
        box_alpha = max(0.0, 1.0 - box_dist / 0.04)
    else:
        box_alpha = 1.0
        
    # Background Gradient: #2563EB (37, 99, 235) to #1D4ED8 (29, 78, 216)
    t = (ny + 1.0) / 2.0
    bg_r = 37 * (1.0 - t) + 29 * t
    bg_g = 99 * (1.0 - t) + 78 * t
    bg_b = 235 * (1.0 - t) + 216 * t
    
    # Pin head center at (0, -0.15), radius = 0.42
    pin_cx = 0.0
    pin_cy = -0.18
    pin_r = 0.42
    
    d_pin_center = math.sqrt((nx - pin_cx)**2 + (ny - pin_cy)**2)
    
    # Pin bottom triangle / point towards (0, 0.55)
    in_pin = False
    if d_pin_center <= pin_r:
        in_pin = True
    elif ny > pin_cy and ny < 0.56:
        half_w = pin_r * (1.0 - (ny - pin_cy) / (0.56 - pin_cy))
        if abs(nx) <= half_w:
            in_pin = True
            
    # Center hole of pin: radius 0.20
    in_hole = False
    if d_pin_center < 0.19:
        in_hole = True
        
    # Center dot / radar pulse
    in_radar = False
    if d_pin_center < 0.09:
        in_radar = True
        
    # Sparkle / Star on top right
    d_spark = math.sqrt((nx - 0.38)**2 + (ny - (-0.38))**2)
    in_spark = False
    if d_spark < 0.15:
        in_spark = True

    if in_spark:
        return (245, 158, 11, int(255 * box_alpha)) # Gold Amber #F59E0B
    elif in_radar:
        return (56, 189, 248, int(255 * box_alpha)) # Sky Blue #38BDF8
    elif in_hole:
        return (30, 64, 175, int(255 * box_alpha)) # Deep Blue #1E40AF
    elif in_pin:
        return (255, 255, 255, int(255 * box_alpha)) # Crisp White #FFFFFF
    else:
        return (int(bg_r), int(bg_g), int(bg_b), int(255 * box_alpha))

os.makedirs('/Users/sviatoslav/projects/gmaps-lead-exporter/icons', exist_ok=True)

for size in [16, 48, 128]:
    png_data = create_png(size, size, render_icon)
    file_path = f'/Users/sviatoslav/projects/gmaps-lead-exporter/icons/icon{size}.png'
    with open(file_path, 'wb') as f:
        f.write(png_data)
    print(f'Generated {file_path} ({len(png_data)} bytes)')
