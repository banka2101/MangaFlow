using System;
using System.IO;
using System.Security.Cryptography;
using System.Threading;
using System.Linq;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.Text;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Host : Form {
    static readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    static string Full(string s){return Path.GetFullPath(Path.Combine(root,s));}
    WebView2 web=new WebView2{Dock=DockStyle.Fill};
    JavaScriptSerializer js=new JavaScriptSerializer{MaxJsonLength=40000000};
    string[] files={};
    Process worker,probe;
    int revision;
    const string imageFilter="Images|*.png;*.jpg;*.jpeg;*.webp;*.bmp";
    static bool Valid(string path){return ".png .jpg .jpeg .bmp .webp".Split(' ').Contains(Path.GetExtension(path).ToLowerInvariant());}
    [STAThread] static void Main(){
        Directory.SetCurrentDirectory(root);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Host());
    }
    Host(){
        Text="MangaFlow";Size=new Size(1140,820);MinimumSize=new Size(740,600);
        StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(248,247,253);
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Controls.Add(web); Shown+=Init;
        FormClosing+=(s,e)=>{StopProbe();Stop();files=new string[0];PruneClips();};
    }
    async void Init(object sender,EventArgs args){
        try{
            Directory.CreateDirectory("data/tmp");Directory.CreateDirectory("output");
            Environment.SetEnvironmentVariable("TEMP",Full("data/tmp"));Environment.SetEnvironmentVariable("TMP",Full("data/tmp"));
            var env=await CoreWebView2Environment.CreateAsync(null,Full("data/web"),new CoreWebView2EnvironmentOptions("--disable-features=msEdgeSidebarV2 --no-first-run --disable-background-networking"));
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;core.Settings.IsZoomControlEnabled=false;
            core.SetVirtualHostNameToFolderMapping("flow.local",Full("ui"),CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting+=(s,e)=>{e.Cancel=e.Uri!="https://flow.local/index.html";};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.WebMessageReceived+=Message;
            core.Navigate("https://flow.local/index.html");
        }catch(Exception e){MessageBox.Show("MangaFlow · WebView2\n"+e.Message);Close();}
    }
    void Send(object data){if(!IsDisposed)web.CoreWebView2.PostWebMessageAsJson(js.Serialize(data));}
    static string Preview(string path,int limit){
        try{
            using(var im=Image.FromFile(path)){
                double scale=Math.Min(1,(double)limit/Math.Max(im.Width,im.Height));
                using(var b=new Bitmap(im,new Size(Math.Max(1,(int)(im.Width*scale)),Math.Max(1,(int)(im.Height*scale)))))
                using(var ms=new MemoryStream()){
                    b.Save(ms,ImageFormat.Jpeg);
                    return "data:image/jpeg;base64,"+Convert.ToBase64String(ms.ToArray());
                }
            }
        }catch{return "";}
    }
    static IEnumerable<string> Scan(string path){
        if(File.Exists(path)){if(Valid(path))yield return path;yield break;}
        if(!Directory.Exists(path)||new DirectoryInfo(path).Attributes.HasFlag(FileAttributes.ReparsePoint))yield break;
        if(Path.GetFullPath(path).TrimEnd('\\').Equals(root.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))yield break;
        foreach(var f in Directory.GetFiles(path))if(Valid(f))yield return f;
        foreach(var dir in Directory.GetDirectories(path))foreach(var f in Scan(dir))yield return f;
    }
    static readonly string vaultRoot=Full("data/keys");
    static string VaultFile(string id,string endpoint){
        using(var sha=SHA256.Create()){
            var bytes=sha.ComputeHash(Encoding.UTF8.GetBytes(id+"\n"+endpoint.Trim()));
            return Path.Combine(vaultRoot,BitConverter.ToString(bytes).Replace("-","")+".txt");
        }
    }
    static string Secret(string id,string endpoint){
        string file=VaultFile(id,endpoint);
        if(File.Exists(file))return File.ReadAllText(file);
        string old=Path.ChangeExtension(file,".bin");
        try{
            if(File.Exists(old)){
                string key=Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(old),null,DataProtectionScope.CurrentUser));
                File.WriteAllText(file,key);
                if(File.ReadAllText(file)==key)File.Delete(old);
                return key;
            }
        }catch(CryptographicException){}
        return "";
    }
    void Vault(Dictionary<string,object> q,string action){
        string id=(string)q["id"], endpoint=(string)q["endpoint"];
        string file=VaultFile(id,endpoint);
        if(action=="forget"){File.Delete(file);File.Delete(Path.ChangeExtension(file,".bin"));}
        if(action=="remember"){
            string key=((string)q["secret"]).Trim();
            if(key.Length==0)return;
            Directory.CreateDirectory(vaultRoot);
            File.WriteAllText(file+".new",key);
            if(File.Exists(file))File.Replace(file+".new",file,null);else File.Move(file+".new",file);
        }
        string stored=Secret(id,endpoint);
        Send(new{kind="vault",id=id,endpoint=endpoint,exists=stored.Length>0,value=stored});
    }
    [System.Runtime.InteropServices.DllImport("shlwapi.dll",CharSet=System.Runtime.InteropServices.CharSet.Unicode,ExactSpelling=true)]
    static extern int StrCmpLogicalW(string a,string b);
    readonly SemaphoreSlim scanGate=new SemaphoreSlim(1);

    void Selection(){
        Send(new{kind="picked",count=files.Length,name=files.Length>0?Path.GetFileName(files[0]):"",names=files.Select(f=>Path.GetFileName(f)).ToArray(),src=files.Length==0?"":Preview(files[0],1050)});
    }
    async Task SelectFiles(string[] paths){
        int generation=revision;
        Send(new{kind="scan",pending=true});
        await scanGate.WaitAsync();
        try{
            var selected=await Task.Run(()=>paths.SelectMany(Scan).OrderBy(s=>s,Comparer<string>.Create(StrCmpLogicalW)).ToArray());
            if(generation!=revision)return;
            if(selected.Length==0){Send(new{kind="empty"});return;}
            files=files.Concat(selected).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
            Selection();
        }finally{scanGate.Release();Send(new{kind="scan",pending=false});}
    }
    readonly List<string> clips=new List<string>();
    void PruneClips(){
        foreach(string path in clips.ToArray()){
            if(files.Contains(path))continue;
            try{File.Delete(path);clips.Remove(path);}catch(IOException){}
        }
    }
    async Task Paste(){
        if(Clipboard.ContainsFileDropList()){
            await SelectFiles(Clipboard.GetFileDropList().Cast<string>().ToArray());return;
        }
        if(Clipboard.ContainsImage()){
            using(var img=Clipboard.GetImage()){
                if(img!=null){
                    var path=Full("data/tmp/Clip-"+Guid.NewGuid().ToString("N").Substring(0,12)+".png");
                    img.Save(path,ImageFormat.Png);clips.Add(path);await SelectFiles(new[]{path});return;
                }
            }
        }
        Send(new{kind="empty"});
    }
    void StopProbe(){
        var p=probe;
        probe=null;
        try{if(p!=null&&!p.HasExited)p.Kill();}catch{}
    }
    async Task TestProvider(Dictionary<string,object> q){
        var token=q["token"];
        var info=new ProcessStartInfo(Full("runtime/python.exe"),"-B -X utf8 worker.py"){
            WorkingDirectory=root,CreateNoWindow=true,UseShellExecute=false,
            RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,
            StandardOutputEncoding=Encoding.UTF8};
        StopProbe();
        try{
            q["key"]=Secret((string)q["engine"],(string)q["endpoint"]);
            using(var p=Process.Start(info)){
                probe=p;
                try{
                    p.BeginErrorReadLine();
                    var bytes=Encoding.UTF8.GetBytes(js.Serialize(q)+"\n");
                    await p.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);
                    p.StandardInput.Close();
                    var line=p.StandardOutput.ReadLineAsync();
                    if(await Task.WhenAny(line,Task.Delay(185000))!=line)throw new TimeoutException();
                    if(probe!=p)return;
                    var result=js.Deserialize<Dictionary<string,object>>(await line);
                    if((string)result["kind"]!="diagnostic")throw new InvalidDataException();
                    Send(result);
                }finally{if(probe==p)StopProbe();}
            }
        }catch{Send(new{kind="diagnostic",token,error="连接测试未完成 · Request failed"});}
    }
    async Task CheckUpdate(string repo){
        var info=new ProcessStartInfo(Full("runtime/python.exe"),"-B -X utf8 updates.py"){
            WorkingDirectory=root,CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8};
        using(var p=Process.Start(info)){
            byte[] payload=Encoding.UTF8.GetBytes(js.Serialize(repo)+"\n");
            await p.StandardInput.BaseStream.WriteAsync(payload,0,payload.Length);
            p.StandardInput.Close();
            string data=await p.StandardOutput.ReadToEndAsync();
            if(IsDisposed||web.IsDisposed)return;
            if(String.IsNullOrWhiteSpace(data))Send(new{kind="update",status="netError"});
            else web.CoreWebView2.PostWebMessageAsJson(data);
        }
    }
    async Task Inventory(){
        var info=new ProcessStartInfo(Full("runtime/python.exe"),"-B -X utf8 worker.py --inventory"){
            WorkingDirectory=root,CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8};
        using(var p=Process.Start(info)){
            var result=await p.StandardOutput.ReadToEndAsync();
            if(!IsDisposed&&!web.IsDisposed&&!String.IsNullOrWhiteSpace(result))web.CoreWebView2.PostWebMessageAsJson(result);
        }
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(e.Source!="https://flow.local/index.html")return;
        try{
            var q=js.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            string action=(string)q["action"];
            if(action=="init"){Send(new{kind="ready",prompt=File.ReadAllText("prompt.txt"),release=js.DeserializeObject(File.ReadAllText("version.json"))});await Inventory();return;}
            if(action=="update"){
                try{await CheckUpdate((string)q["repo"]);}catch{Send(new{kind="update",status="netError"});}
                return;
            }
            if(action=="release"){
                string link=(string)q["url"];
                if(System.Text.RegularExpressions.Regex.IsMatch(link,@"\Ahttps://github\.com/[A-Za-z0-9-]+/[A-Za-z0-9_.-]+/releases/latest\z")&&!link.Contains("/../")&&!link.Contains("/./"))
                    Process.Start(new ProcessStartInfo(link){UseShellExecute=true});
                return;
            }
            if(action=="probe"||action=="listModels"){await TestProvider(q);return;}
            if(action=="stopProbe"){StopProbe();return;}
            if(action=="inventory"){await Inventory();return;}
            if(action=="pasteText"){Send(new{kind="pasteText",value=Clipboard.GetText()});return;}
            if(action=="copyText"){var txt=(string)q["value"];if(txt.Length>0)Clipboard.SetText(txt);return;}
            if(action=="paste"&&worker==null){await Paste();return;}
            if(action=="baiduLink"){Process.Start(new ProcessStartInfo("https://aistudio.baidu.com/account/accessToken"){UseShellExecute=true});return;}
            if(action=="remember"||action=="forget"||action=="check"){Vault(q,action);return;}
            if(action=="clear"){revision++;files=new string[0];return;}
            if(action=="remove"){
                int index=Convert.ToInt32(q["index"]);
                files=files.Where((f,i)=>i!=index).ToArray();Selection();return;
            }
            if(action=="stop"){Stop();Send(new{kind="cancel"});return;}
            if(action=="open"){
                string p=Full((string)q["path"]);
                if(p.StartsWith(Full("output")+"\\",StringComparison.OrdinalIgnoreCase)||p==Full("output")){
                    if(Directory.Exists(p)||File.Exists(p)&&Valid(p))Process.Start(new ProcessStartInfo(p){UseShellExecute=true});
                }return;
            }
            if(action=="link"){
                var url=(string)q["url"];
                if(url.StartsWith("https://www.modelscope.cn/models/")||url.StartsWith("https://github.com/ggml-org/llama.cpp/"))Process.Start(new ProcessStartInfo(url){UseShellExecute=true});return;
            }
            if(action=="models"){Process.Start(new ProcessStartInfo(Full("models")){UseShellExecute=true});return;}
            if(action=="studio"){
                try{
                    if(worker!=null)throw new InvalidOperationException("Busy");
                    string cmd=(string)q["cmd"];
                    if(cmd=="open"){
                        string path=Full((string)q["path"]);
                        bool result=path.StartsWith(Full("output")+"\\",StringComparison.OrdinalIgnoreCase);
                        if(!result||!Valid(path)||!File.Exists(path)){
                            using(var dlg=new OpenFileDialog{Filter="MangaFlow|*.mflow;*.png;*.jpg;*.jpeg;*.webp;*.bmp|Project|*.mflow",RestoreDirectory=true}){
                                if(result&&Directory.Exists(path))dlg.InitialDirectory=path;
                                if(dlg.ShowDialog(this)!=DialogResult.OK){Send(new{kind="studio",cancel=true});return;}
                                path=dlg.FileName;
                            }
                        }
                        q["path"]=path;
                    }
                    if(cmd=="translate"||cmd=="prepare"){
                        string engine=(string)q["engine"];
                        q["key"]=engine=="local"?"":Secret(engine,(string)q["endpoint"]);
                        if(cmd=="prepare")q["paddle"]=(string)q["ocr"]=="paddle"?Secret("paddle","paddle"):"";
                    }
                    await Run(js.Serialize(q));
                }catch(Exception){Send(new{kind="studio",error="操作未完成 · Studio unavailable"});}
                return;
            }
            if(worker!=null)return;
            if(action=="drop")await SelectFiles(e.AdditionalObjects.OfType<CoreWebView2File>().Select(x=>x.Path).ToArray());
            if(action=="pick"||action=="wall"){
                using(var dlg=new OpenFileDialog{Filter=action=="wall"?"Image|*.jpg;*.jpeg;*.png;*.bmp":imageFilter,Multiselect=action=="pick",RestoreDirectory=true}){
                    if(dlg.ShowDialog(this)==DialogResult.OK){
                        if(action=="wall")Send(new{kind="wall",src=Preview(dlg.FileName,2200)});
                        else await SelectFiles(dlg.FileNames);
                    }
                }
            }
            if(action=="folder")using(var d=new FolderBrowserDialog{ShowNewFolderButton=false}){
                if(d.ShowDialog(this)==DialogResult.OK)await SelectFiles(new[]{d.SelectedPath});
            }
            if(action=="run"||action=="download"||action=="delete"){
                if(action=="run"&&files.Length==0)return;
                q["files"]=files;
                if(action=="run"){
                    var engine=(string)q["engine"];
                    q["key"]=engine=="local"?"":Secret(engine,(string)q["endpoint"]);
                    q["paddle"]=(string)q["ocr"]=="paddle"?Secret("paddle","paddle"):"";
                    revision++;files=new string[0];
                }
                try{await Run(js.Serialize(q));}finally{PruneClips();}
            }
        }catch(Exception ex){Send(new{kind="error",message=ex.Message});}
    }
    async Task Run(string line){
        var info=new ProcessStartInfo(Full("runtime/python.exe"),"-B -X utf8 worker.py"){
            WorkingDirectory=root,CreateNoWindow=true,UseShellExecute=false,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8};
        info.EnvironmentVariables["LLAMA_CACHE"]=Full("data/tmp");
        var p=Process.Start(info);worker=p;
        try{
            var err=p.StandardError.ReadToEndAsync();
            var bytes=Encoding.UTF8.GetBytes(line+"\n");
            await p.StandardInput.BaseStream.WriteAsync(bytes,0,bytes.Length);p.StandardInput.Close();
            bool complete=false;
            while(true){
                string row=await p.StandardOutput.ReadLineAsync();
                if(worker!=p)return;
                if(row==null)break;
                if(!row.StartsWith("{"))continue;
                var obj=js.Deserialize<Dictionary<string,object>>(row);
                var kind=(string)obj["kind"];
                if(kind=="done")obj["src"]=Preview((string)obj["image"],1500);
                if(kind=="done"||kind=="error"||kind=="installed"||kind=="studio"){complete=true;worker=null;}
                Send(obj);
                if(complete)break;
            }
            if(!complete&&worker==p){await err;Send(new{kind="error",message="Runtime exited unexpectedly."});}
        }finally{if(worker==p)worker=null;p.Dispose();}
    }
    void Stop(){
        var p=worker;worker=null;revision++;
        if(p==null)return;
        try{if(!p.HasExited)using(var k=Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"taskkill.exe"),"/PID "+p.Id+" /T /F"){UseShellExecute=false,CreateNoWindow=true})){k.WaitForExit(3000);}}catch{}
    }
}
