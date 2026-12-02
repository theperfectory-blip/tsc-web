# Captura de la ventana de PES5 en memoria (sin guardar archivo), para comprobar la fila resaltada del menú.
# Solo lectura: PrintWindow sobre la ventana; no envía teclas ni toca el proceso.
import ctypes, ctypes.wintypes as w
from PIL import Image

def capturar_ventana(titulo='Pro Evolution Soccer 5'):
    u = ctypes.WinDLL('user32'); g = ctypes.WinDLL('gdi32')
    h = u.FindWindowW(None, titulo)
    if not h:
        raise RuntimeError('sin ventana de PES5')
    r = w.RECT(); u.GetClientRect(h, ctypes.byref(r)); W, H = r.right, r.bottom
    if W <= 0 or H <= 0:
        raise RuntimeError('ventana minimizada (sin tamaño de cliente)')
    hdc = u.GetDC(h); mdc = g.CreateCompatibleDC(hdc); bmp = g.CreateCompatibleBitmap(hdc, W, H)
    g.SelectObject(mdc, bmp)
    u.PrintWindow(h, mdc, 3)
    class BIH(ctypes.Structure):
        _fields_ = [('biSize', w.DWORD), ('biWidth', w.LONG), ('biHeight', w.LONG), ('biPlanes', w.WORD),
                    ('biBitCount', w.WORD), ('biCompression', w.DWORD), ('biSizeImage', w.DWORD),
                    ('a', w.LONG), ('b', w.LONG), ('c', w.DWORD), ('d', w.DWORD)]
    bi = BIH(ctypes.sizeof(BIH), W, -H, 1, 32, 0, 0, 0, 0, 0, 0)
    buf = ctypes.create_string_buffer(W * H * 4)
    g.GetDIBits(mdc, bmp, 0, H, buf, ctypes.byref(bi), 0)
    im = Image.frombuffer('RGBA', (W, H), buf, 'raw', 'BGRA', 0, 1).convert('RGB')
    g.DeleteObject(bmp); g.DeleteDC(mdc); u.ReleaseDC(h, hdc)
    return im

if __name__ == '__main__':
    im = capturar_ventana()
    print('tamano', im.size)
    # muestras de las filas del menú principal (800x600): Config. rápida y Almacenar
    for nombre, y in [('Ajustes individual', 184), ('Lanzador', 208), ('Config rapida', 232), ('Almacenar', 256), ('Ayuda', 280)]:
        px = [im.getpixel((x, y)) for x in (300, 340, 400)]
        print(nombre, y, px)
