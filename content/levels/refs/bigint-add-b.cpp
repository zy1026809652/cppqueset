#include <bits/stdc++.h>
using namespace std;

bool lessStr(const string& a, const string& b) {
    if (a.size() != b.size()) return a.size() < b.size();
    return a < b;
}

string subGE(const string& a, const string& b) {
    string res;
    int i = (int)a.size() - 1, j = (int)b.size() - 1, borrow = 0;
    while (i >= 0) {
        int d = (a[i--] - '0') - borrow;
        if (j >= 0) d -= (b[j--] - '0');
        if (d < 0) {
            d += 10;
            borrow = 1;
        } else {
            borrow = 0;
        }
        res.push_back(char('0' + d));
    }
    while (res.size() > 1 && res.back() == '0') res.pop_back();
    reverse(res.begin(), res.end());
    return res;
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    string a, b;
    cin >> a >> b;
    if (a == b) {
        cout << "0\n";
    } else if (lessStr(a, b)) {
        cout << '-' << subGE(b, a) << '\n';
    } else {
        cout << subGE(a, b) << '\n';
    }
    return 0;
}
