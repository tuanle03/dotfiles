# Tmux cho Claude Code

Tmux chạy trong iTerm2, thêm bốn thứ để theo dõi nhiều Claude Code cùng lúc:

- thanh tab cho biết từng Claude đang làm gì
- ảnh hiện ngay trong khung chat, bấm vào thì xem lớn
- một bảng để xem, duyệt và nhắn cho mọi Claude
- dọn worktree và database cũ, mở lại tab sau khi tắt máy

![Thanh tab với bảy trạng thái](images/bar.png)

> Các ảnh ở đây dựng từ màn hình tmux thật, với một cửa hàng giả làm dữ liệu mẫu.

**`prefix` là `Ctrl+Space`.** Bấm rồi thả ra, sau đó mới bấm phím tiếp theo. Ví dụ `prefix a`: bấm `Ctrl+Space`, thả ra, bấm `a`.

## Các phím

| Phím | Việc |
|------|------|
| `prefix a` | Bảng mọi Claude: xem, duyệt, nhắn, nhảy tới |
| `prefix w` | Bảng worktree của repo: mở, dọn |
| `prefix R` | Mở lại các tab của lần chạy trước |
| Bấm vào tab | Tới tab đó |
| Bấm vào ảnh | Xem ảnh lớn |
| `prefix c` | Tab mới |
| `prefix 1` … `9` | Tới tab theo số |
| `prefix Ctrl+h` / `Ctrl+l` | Tab trước / tab sau |
| `prefix h` `j` `k` `l` | Sang khung trái, dưới, trên, phải |
| `prefix z` | Phóng to khung đang đứng, bấm lại để thu về |
| `prefix d` | Rời tmux, mọi thứ vẫn chạy |
| `Shift+Enter` | Xuống dòng trong ô nhập của Claude |

Chuột: lăn để cuộn, kéo để chép trong shell. Giữ `⌥` rồi kéo để chọn chữ theo kiểu iTerm2.

## Thanh tab

| Dấu | Nghĩa |
|-----|-------|
| `◆` hồng, cả tab nhấp nháy | Đang chờ bạn duyệt hoặc trả lời |
| `✗` đỏ | Lượt vừa rồi bị lỗi, bạn chưa xem |
| `✓` xanh | Đã xong, bạn chưa xem |
| `✻` cam, có vệt sáng chạy qua tên | Đang làm |
| `◐` tím, xoay | Có lệnh chạy nền |
| `○` xám | Rảnh |

- Tab nhiều hơn chỗ trống thì tên dài bị rút ngắn trước, tên ngắn giữ nguyên.
- Góc phải là tổng số Claude ở mỗi trạng thái, và phần trăm hạn mức mà từng tài khoản đã dùng. Con số lấy theo hạn mức nào gần hết hơn, 5 giờ hay 7 ngày.
- iTerm2 cũng nhận trạng thái này cho tab của nó và cho Cockpit (`⌥⇧⌘C`).

**Tab shell:** một lệnh chạy từ 30 giây trở lên mà xong lúc bạn đang xem tab khác thì tab hiện `✓ build 34s`, hoặc `✗ build 34s` nếu lệnh lỗi. macOS cũng hiện một thông báo. Mở tab đó ra thì dấu mất.

## `prefix a`: mọi Claude

![Bảng các Claude, bên dưới là màn hình của Claude đang chọn](images/claudes.png)

Danh sách xếp theo mức cần để ý, nửa dưới là màn hình của Claude đang chọn.

| Phím | Việc |
|------|------|
| `Enter` | Tới tab đó |
| `Ctrl+Y` | Chọn dòng đang sáng trong câu hỏi của Claude, thường là `Yes` |
| `Ctrl+N` | Từ chối |
| `Tab` | Gõ một tin nhắn, hoặc số của lựa chọn |
| `Esc` | Đóng bảng |

Nếu câu hỏi đã đổi so với lúc bảng hiện ra thì không có phím nào được gửi. Nếu ô nhập của Claude đó đang có chữ gõ dở thì tin nhắn cũng không được gửi.

## Ảnh trong khung chat

![Ba ảnh thu nhỏ dưới lượt đọc file](images/pictures.png)

Ảnh mà công cụ của Claude trả về (chụp màn hình, đọc file ảnh) hiện thành ảnh nhỏ. Bấm vào thì ảnh mở lớn trong một tab riêng, `Esc` hoặc phím bất kỳ để đóng.

![Ảnh mở lớn trong tab riêng](images/picture-large.png)

Có quá nhiều ảnh trên màn hình thì vài ảnh thành ô xám "bấm để xem", vì tmux không vẽ lại kịp hết. Ô xám vẫn bấm vào xem được. Ảnh bạn dán vào ô nhập thì chưa hiện.

## `prefix w`: worktree

![Bảng các worktree và tình trạng của chúng](images/worktrees.png)

| Phím | Việc |
|------|------|
| `Enter` | Mở worktree trong tab mới, hoặc tới tab đang mở nó |
| `Tab` | Đánh dấu |
| Gõ `dọn` rồi `Ctrl+A` | Đánh dấu mọi dòng dọn được |
| `Ctrl+X` | Xoá các worktree đã đánh dấu, có hỏi lại |
| `Ctrl+D` | Xoá database của các worktree đã mất từ trước |

Worktree được giữ lại nếu còn file chưa commit, còn commit không nằm trên nhánh nào, đang bị khoá, hoặc có Claude đang làm ở đó. Nhánh thì luôn được giữ.

### Database của worktree

Xoá worktree xong, bảng liệt kê các database Postgres trên máy mà chỉ những worktree đó dùng. Gõ `y` mới xoá, chỉ `Enter` thì giữ.

![Câu hỏi trước khi xoá database](images/databases.png)

`Ctrl+D` liệt kê database còn sót của các worktree đã xoá từ trước:

![Danh sách database còn sót](images/left-over.png)

- Database nào thuộc worktree nào được dò từ `DATABASE_URL` trong các lệnh Claude Code đã chạy và trong file `.env*`. Database tạo bằng cách khác thì không hiện.
- Database còn worktree khác dùng, đang có kết nối, hoặc có tên trong `config/database.yml` thì luôn được giữ.
- Xoá database là xoá hẳn, không lấy lại được.

## `prefix R`: mở lại tab

![Danh sách tab của lần chạy trước](images/restore.png)

Sau khi tắt máy hoặc tmux bị đóng, mở tmux lên và bấm `prefix R`. Các tab của lần chạy trước đã đánh dấu sẵn, `Enter` để mở lại. Mỗi Claude tiếp tục đúng cuộc trò chuyện, bằng đúng tài khoản của nó. Trong 10 phút đầu thanh tab có nhắc số tab mở lại được.

## Cài đặt

Cần có:

- macOS, iTerm2 và tmux 3.8 trở lên
- Claude Code
- `fzf`, `ripgrep`
- `gh` (để biết PR đã merge chưa) và `psql` (để dọn database), không bắt buộc
- Zsh với Powerlevel10k, nếu muốn có dấu trên tab shell

```bash
git clone https://github.com/tuanle03/dotfiles.git ~/projects/dotfiles
cd ~/projects/dotfiles
scripts/install.sh
tmux source-file ~/.tmux.conf
```

`scripts/install.sh` cài cả Neovim, Zsh và các phần khác của repo. Chỉ muốn phần tmux thì tạo các liên kết này:

```bash
cd ~/projects/dotfiles
mkdir -p ~/.local/bin ~/.claude/skills
ln -s "$PWD/tmux/.tmux.conf"         ~/.tmux.conf
ln -s "$PWD/tmux/.tmux.conf.vim"     ~/.tmux.conf.vim
ln -s "$PWD/tmux/ai-status"          ~/.local/bin/tmux-ai
ln -s "$PWD/tmux/worktrees"          ~/.local/bin/tmux-worktrees
ln -s "$PWD/claude-mods/tmux-images" ~/.claude/skills/tmux-images
```

Sau đó:

1. Mở shell mới để tab shell có dấu. Shell mở từ trước thì không có.
2. Trong Claude Code đang chạy, gõ `/reload-plugins` để hiện ảnh. Claude mở mới thì tự có.
3. Muốn có phần trăm hạn mức, đặt dòng trạng thái của Claude Code là `.claude/statusline.py` trong repo này.

Nhiều tài khoản Claude: mỗi tài khoản một thư mục `~/.claude-accounts/<tên>/config`. Tên thư mục là tên hiện trên thanh. `prefix R` mở lại tab của tài khoản đó bằng hàm `cc <tên>` trong `zsh/.zshrc`.

## Khi có gì đó sai

| Hiện tượng | Cách xử lý |
|------------|------------|
| Thanh không có dấu nào | `tmux source-file ~/.tmux.conf` |
| Ảnh hiện thành chữ rác | Bấm `prefix a` rồi `Esc`, ảnh được vẽ lại |
| Ảnh không hiện | Gõ `/reload-plugins` trong Claude đó |
| Tab shell không có dấu | Mở shell mới, kiểm tra `tmux -V` từ 3.8 trở lên |
| Không thấy thông báo macOS | Bật thông báo cho Script Editor trong System Settings › Notifications |

Muốn đổi mốc 30 giây: sửa số `30` ở dòng `LONG = …` trong `tmux/ai-status`. Thanh tự chạy lại bản mới sau khi lưu.
