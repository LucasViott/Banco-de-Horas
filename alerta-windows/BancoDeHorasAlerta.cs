// Alerta de saída do Banco de Horas para Windows.
// O site envia o horário previsto de saída pelo protocolo "bancodehoras:". No horário e perto do limite de 2 horas de banco, este
// programa tira o som do mudo, sobe o volume, toca a sirene e abre o site na frente das janelas.
// Não precisa de administrador, não acessa a rede e não lê nada do navegador.
//
// Compilar: mcs -sdk:4.5 -target:winexe -out:BancoDeHorasAlerta.exe -r:System.Windows.Forms -r:System.Drawing BancoDeHorasAlerta.cs
using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Media;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Alerta do Banco de Horas")]
[assembly: AssemblyProduct("Banco de Horas")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Programa
{
    public const string Site = "https://banco-de-horas-rose.vercel.app/";
    const string Protocolo = "bancodehoras";
    const string ChaveProtocolo = @"Software\Classes\" + Protocolo;
    const string ChaveInicio = @"Software\Microsoft\Windows\CurrentVersion\Run";
    const string NomeInicio = "BancoDeHorasAlerta";
    const string NomeMutex = @"Local\BancoDeHorasAlerta";
    const string NomeParar = @"Local\BancoDeHorasAlertaParar";

    public static readonly string Pasta = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "BancoDeHoras");
    static readonly string Executavel = Path.Combine(Pasta, "BancoDeHorasAlerta.exe");
    public static readonly string Agenda = Path.Combine(Pasta, "agenda.txt");
    public static readonly string Disparado = Path.Combine(Pasta, "disparado.txt");
    public static readonly string Teste = Path.Combine(Pasta, "testar.txt");

    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        string arg = args.Length > 0 ? args[0] : "";
        try
        {
            if (arg.StartsWith(Protocolo + ":", StringComparison.OrdinalIgnoreCase)) { Receber(arg); IniciarVigia(); }
            else if (arg == "--vigiar") Vigiar();
            else if (arg == "--desinstalar") Desinstalar();
            else Instalar();
        }
        catch (Exception e)
        {
            MessageBox.Show("Não foi possível concluir.\n\n" + e.Message, "Banco de Horas", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }

    // Qualquer site pode chamar o protocolo, então só estes formatos são aceitos.
    static void Receber(string url)
    {
        Directory.CreateDirectory(Pasta);
        string c = url.Substring(Protocolo.Length + 1).Trim('/').ToLowerInvariant();
        Match m = Regex.Match(c, @"^(sair|testar)/(\d{4}-\d{2}-\d{2})/(\d{2})-(\d{2})$");
        DateTime quando;
        if (m.Success)
        {
            string texto = m.Groups[2].Value + " " + m.Groups[3].Value + ":" + m.Groups[4].Value;
            if (LerData(texto, out quando)) File.WriteAllText(Agenda, texto);
        }
        else if (c == "cancelar") File.Delete(Agenda);
        if (c == "testar" || (m.Success && m.Groups[1].Value == "testar")) File.WriteAllText(Teste, "1");
    }

    public static bool LerData(string texto, out DateTime quando)
    {
        return DateTime.TryParseExact(texto.Trim(), "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out quando);
    }

    static void Instalar()
    {
        PararVigia();
        Directory.CreateDirectory(Pasta);
        string atual = Assembly.GetExecutingAssembly().Location;
        if (!string.Equals(atual, Executavel, StringComparison.OrdinalIgnoreCase)) File.Copy(atual, Executavel, true);

        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(ChaveProtocolo))
        {
            k.SetValue("", "URL:Banco de Horas");
            k.SetValue("URL Protocol", "");
            using (RegistryKey cmd = k.CreateSubKey(@"shell\open\command"))
                cmd.SetValue("", "\"" + Executavel + "\" \"%1\"");
        }
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(ChaveInicio))
            k.SetValue(NomeInicio, "\"" + Executavel + "\" --vigiar");

        IniciarVigia();
        AbrirSite("?alerta=instalado");
    }

    static void Desinstalar()
    {
        PararVigia();
        Registry.CurrentUser.DeleteSubKeyTree(ChaveProtocolo, false);
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(ChaveInicio)) k.DeleteValue(NomeInicio, false);
        foreach (string f in new[] { Agenda, Disparado, Teste }) File.Delete(f);
        MessageBox.Show("O alerta do Banco de Horas foi removido desta máquina.", "Banco de Horas");
    }

    static void IniciarVigia()
    {
        if (File.Exists(Executavel))
            Process.Start(new ProcessStartInfo(Executavel, "--vigiar") { UseShellExecute = false });
    }

    static void PararVigia()
    {
        using (EventWaitHandle parar = new EventWaitHandle(false, EventResetMode.ManualReset, NomeParar))
        {
            parar.Set();
            for (int i = 0; i < 50; i++)
            {
                bool livre;
                using (new Mutex(false, NomeMutex, out livre)) { }
                if (livre) break;
                Thread.Sleep(100);
            }
            parar.Reset();
        }
    }

    static void Vigiar()
    {
        bool primeiro;
        using (new Mutex(false, NomeMutex, out primeiro))
        using (EventWaitHandle parar = new EventWaitHandle(false, EventResetMode.ManualReset, NomeParar))
        {
            if (!primeiro) return;
            Application.Run(new Vigia(parar));
        }
    }

    public static void AbrirSite(string sufixo)
    {
        try { Process.Start(new ProcessStartInfo(Site + sufixo) { UseShellExecute = true }); }
        catch (Exception) { }
    }
    public static void ExecutarDesinstalador()
    {
        Process.Start(new ProcessStartInfo(Executavel, "--desinstalar") { UseShellExecute = false });
    }
}

// Fica na bandeja do sistema conferindo o horário
class Vigia : ApplicationContext
{
    static readonly TimeSpan Validade = TimeSpan.FromHours(4);
    static readonly TimeSpan LimiteBanco = TimeSpan.FromHours(2);
    static readonly TimeSpan AvisoLimite = TimeSpan.FromMinutes(5);
    readonly EventWaitHandle parar;
    readonly NotifyIcon icone;
    readonly System.Windows.Forms.Timer relogio;
    Alerta aberto;

    public Vigia(EventWaitHandle parar)
    {
        this.parar = parar;
        ContextMenuStrip menu = new ContextMenuStrip();
        menu.Items.Add("Abrir Banco de Horas", null, delegate { Programa.AbrirSite(""); });
        menu.Items.Add("Testar alerta", null, delegate { Disparar("Teste de alerta", "É assim que você será avisado na hora de sair."); });
        menu.Items.Add("Desinstalar", null, delegate { Programa.ExecutarDesinstalador(); });
        icone = new NotifyIcon { Icon = SystemIcons.Information, Text = "Alerta do Banco de Horas", ContextMenuStrip = menu, Visible = true };
        relogio = new System.Windows.Forms.Timer { Interval = 2000, Enabled = true };
        relogio.Tick += delegate { Conferir(); };
    }

    void Conferir()
    {
        if (parar.WaitOne(0))
        {
            relogio.Stop();
            if (aberto != null) aberto.Close();
            icone.Visible = false;
            ExitThread();
            return;
        }
        try
        {
            if (File.Exists(Programa.Teste))
            {
                File.Delete(Programa.Teste);
                Disparar("Teste de alerta", "É assim que você será avisado na hora de sair.");
                return;
            }
            if (!File.Exists(Programa.Agenda)) return;
            string texto = File.ReadAllText(Programa.Agenda).Trim();
            DateTime alvo, agora = DateTime.Now;
            if (!Programa.LerData(texto, out alvo) || agora < alvo || agora > alvo + Validade) return;

            // Dois avisos por dia: na hora de sair e perto do limite de banco. Vale o último já alcançado.
            DateTime limite = alvo + LimiteBanco;
            bool pertoDoLimite = agora >= limite - AvisoLimite;
            string aviso = texto + (pertoDoLimite ? " limite" : " saida");
            if (File.Exists(Programa.Disparado) && File.ReadAllText(Programa.Disparado).Trim() == aviso) return;
            File.WriteAllText(Programa.Disparado, aviso);

            if (!pertoDoLimite)
                Disparar("Hora de sair!", "Sua jornada terminou às " + alvo.ToString("HH:mm") + ".\nBata o ponto e registre a saída.");
            else if (agora < limite)
                Disparar("Limite de banco!", "O máximo é 2 horas de banco por dia.\nSaia até " + limite.ToString("HH:mm") + " e registre a saída.");
            else
                Disparar("Limite de banco!", "Você atingiu o máximo de 2 horas de banco às " + limite.ToString("HH:mm") + ".\nBata o ponto e registre a saída.");
        }
        catch (IOException) { } // arquivo em uso: tenta de novo no próximo ciclo
    }

    void Disparar(string titulo, string texto)
    {
        if (aberto != null) aberto.Close();
        aberto = new Alerta(titulo, texto);
        aberto.FormClosed += delegate { aberto = null; };
        aberto.Show();
        aberto.TrazerParaFrente();
        Programa.AbrirSite("");
    }
}

class Alerta : Form
{
    const int DuracaoSirene = 60000;
    readonly SoundPlayer sirene;
    readonly VolumeDoSistema volume = new VolumeDoSistema();
    readonly System.Windows.Forms.Timer fim, pisca;

    public Alerta(string titulo, string texto)
    {
        Color vermelho = Color.FromArgb(185, 28, 28), amarelo = Color.FromArgb(253, 224, 71);
        Text = "Banco de Horas";
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(720, 340);
        Padding = new Padding(10);
        BackColor = amarelo;
        TopMost = true;

        Panel fundo = new Panel { Dock = DockStyle.Fill, BackColor = vermelho };
        Button ok = new Button
        {
            Text = "Entendi", Font = new Font("Segoe UI", 16, FontStyle.Bold), Size = new Size(220, 60),
            BackColor = amarelo, ForeColor = Color.FromArgb(69, 10, 10), FlatStyle = FlatStyle.Flat, Location = new Point(240, 235)
        };
        ok.Click += delegate { Close(); };
        fundo.Controls.Add(ok);
        fundo.Controls.Add(new Label { Text = texto, Font = new Font("Segoe UI", 16), ForeColor = Color.White, TextAlign = ContentAlignment.MiddleCenter, Bounds = new Rectangle(0, 130, 700, 85) });
        fundo.Controls.Add(new Label { Text = titulo, Font = new Font("Segoe UI", 38, FontStyle.Bold), ForeColor = amarelo, TextAlign = ContentAlignment.MiddleCenter, Bounds = new Rectangle(0, 25, 700, 100) });
        Controls.Add(fundo);
        AcceptButton = CancelButton = ok;

        volume.Elevar();
        sirene = new SoundPlayer(Sirene());
        try { sirene.PlayLooping(); } catch (Exception) { }

        fim = new System.Windows.Forms.Timer { Interval = DuracaoSirene, Enabled = true };
        fim.Tick += delegate { Silenciar(); };
        pisca = new System.Windows.Forms.Timer { Interval = 500, Enabled = true };
        pisca.Tick += delegate { BackColor = BackColor == amarelo ? vermelho : amarelo; };
        FormClosed += delegate { Silenciar(); };
    }

    void Silenciar()
    {
        fim.Stop(); pisca.Stop();
        sirene.Stop();
        volume.Restaurar();
    }

    // O Windows só deixa trocar a janela da frente logo após uma tecla; o Alt cumpre esse papel
    public void TrazerParaFrente()
    {
        keybd_event(0x12, 0, 0, UIntPtr.Zero);
        keybd_event(0x12, 0, 2, UIntPtr.Zero);
        SetForegroundWindow(Handle);
        AllowSetForegroundWindow(-1);
    }
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
    [DllImport("user32.dll")] static extern void keybd_event(byte tecla, byte scan, uint flags, UIntPtr extra);

    // WAV de 1 segundo com dois tons alternados, tocado em repetição
    static Stream Sirene()
    {
        const int taxa = 44100;
        MemoryStream s = new MemoryStream();
        BinaryWriter w = new BinaryWriter(s);
        w.Write("RIFF".ToCharArray()); w.Write(36 + taxa * 2); w.Write("WAVEfmt ".ToCharArray());
        w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(taxa); w.Write(taxa * 2); w.Write((short)2); w.Write((short)16);
        w.Write("data".ToCharArray()); w.Write(taxa * 2);
        for (int i = 0; i < taxa; i++)
        {
            double t = (double)i / taxa, hz = t < 0.4 ? 960 : 720;
            w.Write((short)(t < 0.8 ? (Math.Sin(2 * Math.PI * hz * t) >= 0 ? 16000 : -16000) : 0));
        }
        s.Position = 0;
        return s;
    }
}

// Tira do mudo e sobe o volume durante o alerta; depois devolve como estava
class VolumeDoSistema
{
    const float Minimo = 0.7f;
    IAudioEndpointVolume saida;
    float volumeAntes;
    bool mudoAntes;

    public void Elevar()
    {
        try
        {
            IMMDevice dispositivo;
            ((IMMDeviceEnumerator)new MMDeviceEnumerator()).GetDefaultAudioEndpoint(0, 0, out dispositivo);
            Guid iid = typeof(IAudioEndpointVolume).GUID, contexto = Guid.Empty;
            object o;
            dispositivo.Activate(ref iid, 23, IntPtr.Zero, out o);
            IAudioEndpointVolume v = (IAudioEndpointVolume)o;
            v.GetMasterVolumeLevelScalar(out volumeAntes);
            v.GetMute(out mudoAntes);
            saida = v;
            if (volumeAntes < Minimo) v.SetMasterVolumeLevelScalar(Minimo, ref contexto);
            if (mudoAntes) v.SetMute(false, ref contexto);
        }
        catch (Exception) { } // sem dispositivo de som: segue só com o aviso visual
    }

    public void Restaurar()
    {
        if (saida == null) return;
        try
        {
            Guid contexto = Guid.Empty;
            if (volumeAntes < Minimo) saida.SetMasterVolumeLevelScalar(volumeAntes, ref contexto);
            if (mudoAntes) saida.SetMute(true, ref contexto);
        }
        catch (Exception) { }
        saida = null;
    }

    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        void EnumAudioEndpoints(int fluxo, int estados, out IntPtr lista);
        void GetDefaultAudioEndpoint(int fluxo, int papel, out IMMDevice dispositivo);
    }
    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        void Activate(ref Guid iid, int contexto, IntPtr parametros, [MarshalAs(UnmanagedType.IUnknown)] out object o);
    }
    // A ordem dos métodos segue a tabela da interface do Windows
    [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioEndpointVolume
    {
        void RegisterControlChangeNotify(IntPtr n);
        void UnregisterControlChangeNotify(IntPtr n);
        void GetChannelCount(out uint n);
        void SetMasterVolumeLevel(float db, ref Guid contexto);
        void SetMasterVolumeLevelScalar(float nivel, ref Guid contexto);
        void GetMasterVolumeLevel(out float db);
        void GetMasterVolumeLevelScalar(out float nivel);
        void SetChannelVolumeLevel(uint canal, float db, ref Guid contexto);
        void SetChannelVolumeLevelScalar(uint canal, float nivel, ref Guid contexto);
        void GetChannelVolumeLevel(uint canal, out float db);
        void GetChannelVolumeLevelScalar(uint canal, out float nivel);
        void SetMute([MarshalAs(UnmanagedType.Bool)] bool mudo, ref Guid contexto);
        void GetMute([MarshalAs(UnmanagedType.Bool)] out bool mudo);
    }
}
