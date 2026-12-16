"""Check the open channel below the arch in the 1120x680 Chrome sweep."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image


def band_strength(path):
    with Image.open(path) as image:
        assert image.size == (1120,680)
        water = np.asarray(image)[378:397,188:474,1].astype(float)
    # Remove the gradual change of light across the water. Measure the
    # dominant repetitive stripe in each row without averaging out a fan.
    x = np.arange(water.shape[1])
    trend = np.polynomial.polynomial
    residual = water - trend.polyval(x, trend.polyfit(x,water.T,2))
    amplitudes = 2*np.abs(np.fft.rfft(residual,axis=1))/len(x)
    return float(np.median(amplitudes[:,2:15].max(axis=1)))


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    scores = {view:band_strength(folder/(view+'.png')) for view in ('arch','arch-q0','arch-q2','arch-15')}
    print(scores)
    with Image.open(folder/'arch.png') as image:
        reflection = np.asarray(image)[456:510,210:710,1].astype(float)
    noise = np.mean(np.abs(np.diff(reflection,axis=0))>17)
    print('strong adjacent-row jumps',noise)
    assert noise < .15, 'Speckled bridge reflection'
    assert max(scores.values()) < 1.25, 'Visible bands under the arch'
