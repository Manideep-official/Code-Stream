with open('components/ui/Slider.tsx', 'rb') as f:
    original = f.read()
with open('test_slider_new.tsx', 'rb') as f:
    new = f.read()

# Find first difference
for i, (o, n) in enumerate(zip(original, new)):
    if o != n:
        print(f"Difference at byte {i}: original={o} ({chr(o) if 32 <= o < 127 else '?'}) new={n} ({chr(n) if 32 <= n < 127 else '?'})")
        break
else:
    if len(original) != len(new):
        print(f"Length difference: original={len(original)}, new={len(new)}")
    else:
        print("Files are identical")
