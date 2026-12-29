# Hàng đợi và năng lực phục vụ photobooth

**Đề xuất để đo tại chỗ, chưa phải quyết định vận hành hoặc số liệu RBS.** Một lượt là một nhóm, kể cả một người; một bản in là một tờ. Không suy số người từ số lượt. Ưu tiên luồng số: xin đồng ý trước xem trước, chụp đủ ô, chụp lại từng ô nếu cần, lưu bền vững đã kiểm tra, bàn giao riêng rồi giải phóng booth. Chỉnh ảnh, thanh toán, in và nhận giấy ở luồng riêng sau QR. Camera tắt khi rảnh; xóa màn hình khách trước trước khi nhận nhóm mới. Không cần AI, cử chỉ, âm thanh hay chuyển động.

## Ranh giới thời gian và chín cấu hình

Mọi thời gian bên dưới tính bằng **giây/lượt** trừ khi nêu khác. Đặt đồng hồ từ lúc nhóm được mời vào đến lúc màn hình đã được xóa, booth có thể nhận nhóm tiếp theo. Không tính thời gian khách đang đứng đợi vào thời gian chiếm booth.

- `A`: đón, đồng ý, vào vị trí và xem trước; đo theo cỡ nhóm.
- `C`: khởi động và đếm ngược **một lần trước tấm đầu**, độc lập với `I`. `I`: khoảng giữa hai lần chụp liên tiếp, đo từ lần chụp trước đến lần sau; không mặc nhiên đồng nhất với `C`. Nếu thực tế đếm ngược lại từng tấm, đưa các khoảng đó vào `I`, không cộng hai lần.
- `n`: số ô 2, 4 hoặc 6; `X`: tổng thời gian chụp/xử lý chặn đường găng chưa nằm trong khoảng `C` hoặc `I`. Phần chụp cơ sở `P = C + (n − 1) × I + X`.
- `R`: tổng thời gian tăng thêm do chụp lại từng ô, tính cả chọn ô, đếm, chụp và xử lý. Chỉnh ảnh sau QR không tính vào thời gian chiếm booth. Không ép chụp lại; trung bình cho tổ hợp = tỷ lệ dùng × thời gian thêm khi dùng. Trường hợp thất bại, gián đoạn, khách bỏ và thời gian khôi phục đo riêng, không loại khỏi thời gian mở.
- `F`: từ ảnh cuối đã sẵn sàng đến render và xác nhận lưu bền vững thành công; `H`: bàn giao riêng, khách rời và xóa màn hình. Nếu một bước thực sự chạy song song, đo **đường găng** thay vì cộng trùng. Chưa xác minh lưu thì không báo đã lưu; lỗi đường dẫn công khai không đồng nghĩa ảnh cục bộ mất.

**Bảng minh họa tổng hợp:** chỉ thay `I`; giả sử `C=5`, `X=0`, `A=25`, `F=10`, `H=10`, không chụp lại, các bước nối tiếp. `S = A + P + F + H = 50 + (n−1)I`, đơn vị giây/lượt. Đây không phải giá trị mặc định hoặc đo thực tế; nếu 5/10/15 giây là countdown trước từng tấm trong cấu hình thực, định nghĩa lại và đo `C`, `I` tương ứng.

| Số ô | I = 5 s: P / S | I = 10 s: P / S | I = 15 s: P / S |
|---:|---:|---:|---:|
| 2 | 10 / 55 | 15 / 60 | 20 / 65 |
| 4 | 20 / 65 | 35 / 80 | 50 / 95 |
| 6 | 30 / 75 | 55 / 100 | 80 / 125 |

Ví dụ 4 ô, I=10: P=5+3×10=35 s; S=25+35+10+10=80 s. Nếu 20% lượt chụp lại, mỗi lượt đó thêm trung bình 20 s, phần tăng trung bình = 0,2×20=4 s; S trung bình giả định 84 s, trần booth liên tục lý tưởng 3.600/84 ≈ **42,9 lượt/giờ**, chưa gồm downtime, nhân lực, tắc hàng hay phân bố giờ cao điểm. Không hứa con số này cho sự kiện.

## Nhóm người và phân bổ nhân sự

| Nhóm | Điều cần đo, không giả định số giây | Chọn luồng |
|---|---|---|
| 1 người | Tự vào khung, đọc/đồng ý, tiếp cận bàn giao. | Ảnh số; một bản hoặc nhiều bản nếu có nhu cầu. |
| 2 người | Thời gian hai người vào khung và thống nhất; không nhân đôi mặc định. | Như trên; tách số bản khỏi số người. |
| 3–5 người | Sắp vị trí, hỗ trợ, chỉnh lại; đo riêng. | Nếu vừa khung và ai cũng đồng ý, một lượt; số bản tùy chọn. |
| Nhóm lớn hơn 5 | Đo khả năng vừa khung, đồng ý, ra vào; không hứa vừa hoặc tự chia nhóm. | Thỏa thuận chia lượt nếu cần; mỗi lượt có chi phí chụp riêng. |

**Một người trực:** người đó vừa hỗ trợ booth vừa xử lý in và giao; không coi việc người trực làm tại máy in là song song với trợ giúp cần có ở booth. Đo tổng giây lao động `B`/lượt số và `J`/bản in, cộng cả nhận đơn, kiểm tra giấy, đối soát, giao; giới hạn nhân lực xấp xỉ `3600 / (B + kJ)` lượt/giờ với `k` là số bản trung bình mỗi lượt. Nếu khối việc này ngăn nhóm tiếp theo vào booth, đo cả thời gian booth rảnh nhưng không có người phục vụ và tính vào công suất hiệu dụng. Một người có thể **tạm dừng nhận đơn in mới mà vẫn tiếp tục chụp**, sau khi thông báo và bảo vệ các đơn đã nhận.

**Hai người trực:** phân công một người booth, một người in/giao; đo lại `B`, `J` và công suất từng người, không mặc định gấp đôi. Trần vận hành liên tục không vượt nút thắt nhỏ nhất trong công suất booth, người booth, máy in và người in; quy đổi tất cả về lượt/giờ bằng số bản trung bình. Nếu người thứ hai còn đón khách hoặc xử lý lỗi thì khấu trừ thời gian đó. Tách vật lý khu lấy ảnh riêng và lối ra khỏi hàng vào.

## In: bản, lệnh và hỗn hợp nhu cầu

`k = Σ(tỷ lệ lượt loại i × số bản loại i)`, kể cả lượt số có 0 bản. Với máy in đã đo `μp` **bản đạt kiểm tra/giờ mở in**, trần lý tưởng theo hỗn hợp là `μp / k` lượt/giờ nếu `k > 0`, rồi so với năng lực booth và nhân viên. `μp` phải bao gồm đổi giấy, lỗi, kiểm tra thực tế và giờ máy không chạy; không lấy tốc độ động cơ làm năng lực giao. Nếu `k=0`, nhánh in không giới hạn luồng số.

**Ví dụ hoàn toàn giả định:** đo mô phỏng được 48 bản đạt/giờ mở in, còn booth là 41,4 lượt/giờ lý tưởng và nhân viên đủ sức. Hỗn hợp 50% chỉ số, 30% một bản, 20% ba bản có `k=0×0,5+1×0,3+3×0,2=0,9` bản/lượt; trần in 48/0,9 ≈ 53,3 lượt/giờ, nên booth là nút thắt ở các giả định này. Nếu mọi lượt đòi 3 bản: 48/3 = 16 lượt/giờ; hàng in có thể tăng dù booth vẫn chụp được. Với một bản/lượt, 48 lượt/giờ là trần nhánh in trước giới hạn khác. Không suy các kết quả này cho RBS.

**Thời gian khách:** từ vào hàng tới rời camera là `Wb + S`, `Wb` là chờ vào booth. Khách lấy ảnh số có thêm thời gian truy cập/tải trên điện thoại nếu họ chọn; `S` không bao gồm tải. Với khách in, đo từ yêu cầu tới giấy đã kiểm và tới giao: chia đoạn **xác minh/duyệt**, **chờ tới lượt gửi**, **máy xử lý và kiểm giấy**, **chờ khách nhận**; chỉ cộng đoạn không trùng, đo riêng thời gian từ xem QR đến gửi yêu cầu nếu muốn đo đầu-cuối. Đơn một bản dùng một suất in, đơn `k` bản dùng `k` suất; thời điểm sẵn sàng toàn đơn không sớm hơn lúc bản cuối đạt. Người trực dự báo thô theo `(bản còn tồn trước đơn + số bản đơn mới) / μp`, cộng phần xác minh/giao chưa tính và nói rõ chưa biết khi máy hoặc job chưa đối soát. Không cộng các đoạn in vào thời gian chiếm camera.

**Mỗi bản phải được đối soát:** đã yêu cầu/duyệt → đã gửi máy → giấy vật lý đã kiểm tra đạt → đã giao; lưu số bản theo từng trạng thái. Nếu gửi xong mất kết nối hoặc không rõ máy đã in, ghi **không rõ**, kiểm tra máy, khay giấy và đơn trước quyết định của người trực; không tự gửi lại hoặc thu thêm tiền. Bản lỗi, hủy, bản thiếu và bản in lại có lý do được ghi riêng. Chỉ thu tiền khi chính sách giá, hoàn tiền, năng lực và cách xử lý lỗi đã được ban tổ chức quyết định; nếu chưa rõ, không nhận thanh toán. Không phơi ảnh hay mã nhận cho nhóm khác.

## Hàng chờ: trung bình không phải lời hứa

Theo [ghi chú Little's Law của Karl Sigman, Columbia](https://www.columbia.edu/~ks20/stochastic-I/stochastic-I-LL.pdf), khi các giới hạn trung bình dài hạn phù hợp tồn tại và hữu hạn, `L = λW`; chọn riêng vùng **chỉ chờ** thì `Lq = λe × Wq`. `Lq` là số nhóm chờ trung bình theo thời gian, `λe` là nhóm thực sự **vào hàng** mỗi giờ, `Wq` là giờ chờ trung bình của cùng tập nhóm. Ví dụ tổng hợp `Lq=3`, `λe=12 nhóm/giờ` thì `Wq=0,25 giờ = 15 phút`. Đây không dự báo thời gian từng nhóm hay p90.

Đếm người đến hỏi, người thực sự vào hàng, người từ chối chờ/bỏ đi trước khi vào (*balking*) và người bỏ sau khi vào riêng; không dùng lượng người đi ngang làm `λe`. Nếu đo thời gian chỉ với nhóm được phục vụ, phải báo riêng người bỏ, chưa hoàn tất và khoảng theo dõi; không giấu thời gian của họ. Khi đợt lớp kéo đến hoặc chương trình vừa kết thúc, hàng đang tích tụ: trung bình ổn định không mô tả đợt đó. Ghi số nhóm chờ tại đầu/cuối mỗi khoảng, thời gian chờ thực tế, trung vị, p90 nếu đủ mẫu, số mẫu và lâu nhất; không suy p90 từ Little. So sánh tốc độ vào và rời hàng theo cửa sổ ngắn; bao gồm hàng đầu kỳ và nhóm còn chờ cuối kỳ.

## Ngưỡng điều phối từ số đo, không từ bảng giả định

Trước ca, người phụ trách thống nhất giới hạn chờ tối đa chấp nhận được `Wmax` và thời điểm đóng hàng theo giờ đóng gian; chưa có số được duyệt thì không hứa thời gian chờ. Đo năng lực hiệu dụng gần đây của booth `μb` lượt/phút và nhánh in `μp` bản/phút trong điều kiện tương tự, gồm thời gian chết và nhân sự thực có. Khi mẫu nhỏ, thiết bị hoặc nhân sự thay đổi, coi dự báo chưa chắc và đo lại; dự trữ thời gian cho biến động, không chạy sát trần.

1. **Chuyển người hoặc giảm mời thêm:** nếu số nhóm chờ `q` cộng thời gian còn lại của lượt đang chụp ước tính khiến `q/μb + thời gian còn lại` vượt `Wmax`, hoặc `λe > μb` kéo dài qua các cửa sổ quan sát, báo chờ thực tế và điều phối người sang nút thắt nếu có thể. Không hứa mỗi nhóm đợi đúng dự báo; nhóm đông và retake làm đuôi dài hơn.
2. **Tạm ngừng nhận lượt mới:** nếu không thể phục vụ hàng hiện có trước đóng gian, không có đủ người vận hành an toàn, hoặc ảnh/mã riêng có nguy cơ lộ. Báo lý do, tiếp tục xử lý các lượt đã nhận an toàn. Chỉ mở khi năng lực và riêng tư được khôi phục.
3. **Tạm dừng bán/nhận in mới, không dừng chụp số:** tính `Qp/μp` với `Qp` gồm số bản chưa hoàn thành của đơn đã duyệt, kể cả bản đang in; tránh cộng trùng phần đang in. Nếu ước tính quá thời gian nhận giấy đã thỏa thuận, vượt thời gian còn đến đóng ca, hoặc `μp` chưa đo/không tin cậy, dừng nhận đơn in và giải thích. Dùng `μp` thấp hơn khi thiếu người, giấy hoặc máy lỗi. Đợt nhóm đông nhiều bản cần tính từng bản ngay khi nhận, không chỉ đếm số đơn.
4. **Trạng thái không rõ:** nếu có bản gửi máy chưa đối soát, giữ số bản không rõ trong Qp cho đến khi kiểm tra; nếu không xác định được số bản còn phải làm hoặc không thể bảo đảm giao đúng, tạm dừng nhận in. Đối chiếu khay giấy, hàng máy và đơn; không tự in lại. Mở lại sau khi đối soát, có giấy/người và dự báo nằm trong giới hạn đã duyệt. Trường hợp mất máy in, bảo toàn ảnh số và xử lý nghĩa vụ đơn đã nhận theo chính sách đã chốt.

Ví dụ giả định: `μp=0,8 bản/phút`, 8 bản còn xử lý kể cả đang in, không có tình trạng không rõ, dự kiến 8/0,8=10 phút; nếu giới hạn nhận giấy đã duyệt là 8 phút, dừng nhận in mới. Đây là ước tính trung bình, không bảo đảm thời gian tối đa, và không xét thời gian giao riêng nếu chưa được bao trong μp.

## Phiếu đo ngắn tại sự kiện

Chạy thử có đồng ý trên thiết bị, giấy, phiên bản khung, cấu hình và nhân sự dự kiến. Ghi giờ mở/đóng, số người trực, sự cố, thay giấy, các đợt lớp, giờ máy dừng; không chụp hay ghi ảnh, tên, số điện thoại, QR, URL, IP hoặc dấu vân tay. Mã QR là thông tin truy cập riêng, không đưa vào log hay phân tích. Một mã phiếu đếm ngẫu nhiên dùng tại chỗ nếu cần đối soát in, cất riêng và xử lý theo chính sách được duyệt, không dùng nhận dạng khách.

| Phiếu | Trường tối thiểu |
|---|---|
| Đợt 5–15 phút, chọn trước | Giờ đầu/cuối; nhóm đang chờ đầu/cuối; đến hỏi, từ chối chờ, vào hàng, bỏ sau vào, bắt đầu, kết thúc, lỗi; số nhân viên và thời gian booth/máy in ngừng. |
| Lượt mẫu liên tiếp, gồm hủy/lỗi | Cỡ nhóm 1/2/3–5/>5; số ô; I và C thực; giờ vào hàng, vào booth, tấm đầu/cuối, lưu đã kiểm tra, giải phóng; A, R, E, F, H hoặc mốc đủ tính chúng; số lần thay ô; ảnh số/in; số bản. |
| Bản in | Số đã duyệt, đã gửi, không rõ, đạt kiểm tra, lỗi, đã giao; thời gian gửi, giấy đạt, giao; đổi giấy và gián đoạn. Đối chiếu theo từng bản, không coi gửi máy là giao. |

Quy trình: (1) chốt ranh giới và đồng hồ; (2) quan sát vài lượt liên tiếp cả giờ vắng lẫn đông, cả cỡ nhóm và nhu cầu in khác nhau, không chỉ lượt thành công; (3) tính trung vị, p90 nếu đủ dữ liệu, số mẫu, tổng lượt/giờ mở, bản đạt/giờ mở in và tỷ lệ từng loại; (4) đối chiếu số đầu/cuối, ghi lượt chưa hoàn tất; (5) xác định ngưỡng cùng ban tổ chức và thử lại sau thay đổi. Mẫu ít hoặc chưa bao phủ nhóm lớn, gián đoạn, bản không rõ thì ghi **chưa đủ dữ liệu**, không công bố công suất sự kiện.

## Nguồn và giới hạn

- **Little:** [Columbia, Notes on Little’s Law](https://www.columbia.edu/~ks20/stochastic-I/stochastic-I-LL.pdf), trang 1–4, nguồn học thuật sơ cấp cho lập luận sample-path và định nghĩa; hỗ trợ hệ thức trung bình dài hạn, không chứng minh thời gian chờ ngắn hạn tại RBS.
- **Canon:** [Canon Europe, thông số SELPHY CP1000](https://www.canon-europe.com/for_home/product_finder/printers/direct_photo/selphy_cp1000/specifications/) ghi postcard 148 × 100 mm khoảng **47 giây từ lúc bắt đầu in, không gồm thao tác giấy**, thay đổi theo kích thước dữ liệu và phương thức in. `3600/47 ≈ 76,6` bản/giờ chỉ là quy đổi lý thuyết theo giả định lặp đúng nhịp hãng; không thay `μp` đo tại quầy. Không gán thông số của model khác cho CP1000. Đo lại trên Windows, driver, khổ, giấy và nhân sự thật; xem [quy trình in](../04-printing/README.md). Tra cứu Argus có engine không phản hồi; trang thông số đúng model đã đọc trực tiếp.
