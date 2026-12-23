#include <bits/stdc++.h>
using namespace std;

struct Student {
    string name;
    int score;
};

int main() {
    int n;
    cin >> n;
    vector<Student> a(n);
    for (int i = 0; i < n; ++i) cin >> a[i].name >> a[i].score;
    sort(a.begin(), a.end(), [](const Student &p, const Student &q) {
        if (p.score != q.score) return p.score > q.score;
        return p.name < q.name;
    });
    for (int i = 0; i < n; ++i) cout << a[i].name << ' ' << a[i].score << '\n';
    return 0;
}
