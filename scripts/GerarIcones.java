import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.Image;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Path;
import javax.imageio.ImageIO;

class GerarIcones {
    private static final Path RECURSOS = Path.of("android/app/src/main/res");

    public static void main(String[] args) throws IOException {
        var original = ImageIO.read(Path.of("public/logo-belem.png").toFile());
        if (original.getWidth() != 462 || original.getHeight() != 460) {
            throw new IllegalArgumentException("Confira as dimensões e o centro do selo original.");
        }

        // Área circular da marca no PNG fornecido, sem a moldura externa.
        var selo = original.getSubimage(10, 8, 452, 452);
        String[] densidades = {"mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"};
        int[] tamanhos = {48, 72, 96, 144, 192};
        for (int i = 0; i < densidades.length; i++) {
            var pasta = RECURSOS.resolve("mipmap-" + densidades[i]);
            int lado = tamanhos[i];
            salvar(selo, pasta.resolve("ic_launcher.png"), lado, lado * 11 / 12, true);
            salvar(selo, pasta.resolve("ic_launcher_round.png"), lado, lado, false);
            salvar(selo, pasta.resolve("ic_launcher_foreground.png"), lado * 108 / 48, lado * 64 / 48, false);
        }
        salvar(selo, Path.of("public/favicon.png"), 64, 64, false);
        salvar(selo, RECURSOS.resolve("drawable-nodpi/splash.png"), 720, 452, false);
    }

    private static void salvar(BufferedImage selo, Path arquivo, int lado, int diametro, boolean fundo)
            throws IOException {
        var saida = new BufferedImage(lado, lado, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = saida.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        if (fundo) {
            g.setColor(Color.WHITE);
            g.fillRoundRect(0, 0, lado, lado, lado / 3, lado / 3);
        }

        var marca = new BufferedImage(diametro, diametro, BufferedImage.TYPE_INT_ARGB);
        var desenho = marca.createGraphics();
        desenho.drawImage(selo.getScaledInstance(diametro, diametro, Image.SCALE_AREA_AVERAGING), 0, 0, null);
        desenho.setComposite(java.awt.AlphaComposite.DstIn);
        var mascara = new BufferedImage(diametro, diametro, BufferedImage.TYPE_INT_ARGB);
        var circulo = mascara.createGraphics();
        circulo.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        circulo.fillOval(0, 0, diametro, diametro);
        circulo.dispose();
        desenho.drawImage(mascara, 0, 0, null);
        desenho.dispose();
        int margem = (lado - diametro) / 2;
        g.drawImage(marca, margem, margem, null);
        g.dispose();
        ImageIO.write(saida, "png", arquivo.toFile());
    }
}
