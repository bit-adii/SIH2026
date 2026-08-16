import numpy as np
import rasterio
from rasterio.transform import from_origin
import os

def generate_perlin_noise_2d(shape, res):
    def f(t):
        return 6*t**5 - 15*t**4 + 10*t**3
    
    delta = (res[0] / shape[0], res[1] / shape[1])
    d = (shape[0] // res[0], shape[1] // res[1])
    grid = np.mgrid[0:res[0]:delta[0],0:res[1]:delta[1]].transpose(1, 2, 0) % 1
    # Gradients
    angles = 2*np.pi*np.random.rand(res[0]+1, res[1]+1)
    gradients = np.dstack((np.cos(angles), np.sin(angles)))
    
    g00 = gradients[0:-1,0:-1].repeat(d[0], 0).repeat(d[1], 1)
    g10 = gradients[1:,0:-1].repeat(d[0], 0).repeat(d[1], 1)
    g01 = gradients[0:-1,1:].repeat(d[0], 0).repeat(d[1], 1)
    g11 = gradients[1:,1:].repeat(d[0], 0).repeat(d[1], 1)
    
    n00 = np.sum(grid * g00, 2)
    n10 = np.sum(np.dstack((grid[:,:,0]-1, grid[:,:,1])) * g10, 2)
    n01 = np.sum(np.dstack((grid[:,:,0], grid[:,:,1]-1)) * g01, 2)
    n11 = np.sum(np.dstack((grid[:,:,0]-1, grid[:,:,1]-1)) * g11, 2)
    
    t = f(grid)
    n0 = n00*(1-t[:,:,0]) + t[:,:,0]*n10
    n1 = n01*(1-t[:,:,0]) + t[:,:,0]*n11
    return np.sqrt(2)*((1-t[:,:,1])*n0 + t[:,:,1]*n1)

def add_craters(dem, num_craters=50, max_radius=30, depth_factor=0.3):
    height, width = dem.shape
    for _ in range(num_craters):
        cx = np.random.randint(0, width)
        cy = np.random.randint(0, height)
        radius = np.random.randint(5, max_radius)
        depth = radius * depth_factor
        
        y, x = np.ogrid[-cy:height-cy, -cx:width-cx]
        dist_sq = x*x + y*y
        
        mask = dist_sq <= radius**2
        
        # Parabolic crater shape
        crater_shape = depth * (dist_sq / (radius**2) - 1)
        
        dem[mask] += crater_shape[mask]
        
        # Rim
        rim_mask = (dist_sq > radius**2) & (dist_sq <= (radius*1.2)**2)
        rim_shape = depth * 0.2 * (1 - (dist_sq - radius**2) / ((radius*1.2)**2 - radius**2))
        dem[rim_mask] += rim_shape[rim_mask]
        
    return dem

def generate_mock_dem(output_path, width=1024, height=1024, resolution=5.0):
    print(f"Generating mock {resolution}m DEM...")
    
    # Generate base terrain
    noise1 = generate_perlin_noise_2d((height, width), (8, 8)) * 50
    noise2 = generate_perlin_noise_2d((height, width), (32, 32)) * 10
    dem = noise1 + noise2
    
    # Base elevation offset
    dem += 1500.0 
    
    # Add craters
    dem = add_craters(dem, num_craters=20, max_radius=40)
    dem = add_craters(dem, num_craters=80, max_radius=15)
    
    # Save as GeoTIFF
    transform = from_origin(0.0, height * resolution, resolution, resolution)
    
    with rasterio.open(
        output_path,
        'w',
        driver='GTiff',
        height=height,
        width=width,
        count=1,
        dtype=dem.dtype,
        crs='+proj=latlong',
        transform=transform,
    ) as dst:
        dst.write(dem, 1)
        
    print(f"Saved mock DEM to {output_path}")

if __name__ == '__main__':
    output_dir = 'datasets/mock_dem'
    os.makedirs(output_dir, exist_ok=True)
    generate_mock_dem(os.path.join(output_dir, 'mock_5m_dem.tif'), width=512, height=512, resolution=5.0)
